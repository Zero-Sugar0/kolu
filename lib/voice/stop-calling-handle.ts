import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  autopilotLead,
  contact,
  contactIdentifier,
  voiceCall,
} from "@/lib/db/schema";
import { decide, predicateProbability } from "@/lib/decisions/client";
import { isDecisionsEnabled } from "@/lib/decisions/config";
import {
  normalizePhone,
  phonesFromLeadProfile,
} from "@/lib/followups/contact-rules";
import { decryptSecret } from "@/lib/voice/crypto";
import { notifyOwner } from "@/lib/voice/notify";
import {
  isStopCallingNo,
  isStopCallingYes,
  latestUserText,
  STOP_CALLING_CONFIRM_QUESTION,
  STOP_CALLING_PENDING_NOTE,
  type StopCallingIntent,
  type StopCallingState,
  stopCallingIntent,
} from "@/lib/voice/stop-calling";
import {
  addDoNotCall,
  getCallById,
  getVoiceAccount,
  isDoNotCall,
} from "@/lib/voice/store";
import { updateLiveCall } from "@/lib/voice/twilio";

const STOP_CONFIRM_MIN = 0.85;
const STOP_REJECT_MAX = 0.2;

export async function confirmStopCallingIntent(
  text: string,
  intent: StopCallingIntent
): Promise<StopCallingIntent> {
  // A clear none stays none. Jev may confirm an unclear phrase, and it may
  // reject a phrase the detector called a stop, but it cannot create a stop
  // from a phrase the detector already rejected.
  if (intent === "none") {
    return "none";
  }
  if (!isDecisionsEnabled()) {
    return intent === "stop" ? "stop" : "confirm";
  }
  const result = await decide({
    questions: [
      {
        instructions:
          "The speaker is asking this business to stop calling or contacting them in the future. A request to call later, a calendar change, a newsletter unsubscribe, or a quoted phrase is not that request.",
        name: "stop_calling",
        type: "predicate",
      },
    ],
    state: text.slice(0, 2000),
  });
  const probability = predicateProbability(result, "stop_calling");
  if (probability === null) {
    return intent === "stop" ? "stop" : "confirm";
  }
  if (probability >= STOP_CONFIRM_MIN) {
    return "stop";
  }
  if (probability <= STOP_REJECT_MAX) {
    return "none";
  }
  return "confirm";
}

export async function markContactDoNotContact(input: {
  phone?: string | null;
  userId: string;
}): Promise<void> {
  const phone = normalizePhone(input.phone);
  if (!phone) {
    return;
  }
  const owners = await db
    .select({ contact })
    .from(contactIdentifier)
    .innerJoin(contact, eq(contact.id, contactIdentifier.contactId))
    .where(
      and(
        eq(contactIdentifier.userId, input.userId),
        eq(contactIdentifier.value, phone)
      )
    );
  for (const row of owners) {
    // biome-ignore lint/performance/noAwaitInLoops: each matching contact is marked in turn
    await db
      .update(contact)
      .set({ doNotContact: true, updatedAt: new Date() })
      .where(eq(contact.id, row.contact.id));
    if (row.contact.leadId) {
      await db
        .update(autopilotLead)
        .set({ status: "do_not_contact", updatedAt: new Date() })
        .where(
          and(
            eq(autopilotLead.id, row.contact.leadId),
            eq(autopilotLead.userId, input.userId)
          )
        );
    }
  }
  const leads = await db
    .select({ id: autopilotLead.id, profile: autopilotLead.profile })
    .from(autopilotLead)
    .where(eq(autopilotLead.userId, input.userId));
  for (const lead of leads) {
    if (!phonesFromLeadProfile(lead.profile).includes(phone)) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: each exact phone match is marked in turn
    await db
      .update(autopilotLead)
      .set({ status: "do_not_contact", updatedAt: new Date() })
      .where(
        and(
          eq(autopilotLead.id, lead.id),
          eq(autopilotLead.userId, input.userId)
        )
      );
  }
}

export async function hangUpCall(callId: string): Promise<void> {
  const call = await getCallById(callId);
  if (!call?.twilioSid) {
    return;
  }
  const account = await getVoiceAccount(call.userId);
  if (!account) {
    return;
  }
  try {
    await updateLiveCall(
      {
        accountSid: account.twilioAccountSid,
        authToken: decryptSecret(account.twilioAuthTokenEnc),
      },
      call.twilioSid,
      { status: "completed" }
    );
  } catch (error) {
    console.error("[voice] hang up after stop-calling failed", {
      callId,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }
}

export type StopCallingHandleResult = {
  ask: string | null;
  stopped: boolean;
};

async function saveStopCallingState(
  callId: string,
  state: StopCallingState,
  askedTurn: number | null
) {
  await db
    .update(voiceCall)
    .set({
      stopCallingAskedTurn: askedTurn,
      stopCallingState: state,
    })
    .where(eq(voiceCall.id, callId));
}

export async function callAllowsDoNotCall(call: {
  stopCallingState: string;
  transcript: { role?: unknown; text?: unknown }[];
}): Promise<boolean> {
  if (call.stopCallingState === "confirmed") {
    return true;
  }
  const latest = latestUserText(call.transcript);
  if (stopCallingIntent(latest) !== "stop") {
    return false;
  }
  const intent = await confirmStopCallingIntent(latest, "stop");
  return intent === "stop";
}

export async function requestStopCallingConfirmation(
  callId: string,
  askedTurn: number
) {
  await saveStopCallingState(callId, "asked", askedTurn);
  return {
    ask: STOP_CALLING_CONFIRM_QUESTION,
    instruction: STOP_CALLING_PENDING_NOTE,
    saved: false,
  };
}

export async function handleStopCalling(input: {
  callId: string;
  turns?: { role?: unknown; text?: unknown }[];
}): Promise<StopCallingHandleResult> {
  const call = await getCallById(input.callId);
  if (!call) {
    return { ask: null, stopped: false };
  }
  if (input.turns) {
    let state = call.stopCallingState as StopCallingState;
    let askedTurn = call.stopCallingAskedTurn;
    let ask: string | null = null;
    const transcript = call.transcript ?? [];
    const batchStart = Math.max(0, transcript.length - input.turns.length);
    for (const [offset, turn] of input.turns.entries()) {
      if (turn.role !== "user" || typeof turn.text !== "string") {
        continue;
      }
      const turnIndex = batchStart + offset;
      if (state === "asked") {
        const firstAnswer =
          askedTurn === null ||
          transcript
            .slice(askedTurn + 1, turnIndex)
            .every((item) => item.role !== "user");
        if (!firstAnswer) {
          state = "none";
          askedTurn = null;
        } else if (isStopCallingYes(turn.text)) {
          state = "confirmed";
          askedTurn = null;
          continue;
        } else if (isStopCallingNo(turn.text)) {
          state = "declined";
          askedTurn = null;
          continue;
        } else if (stopCallingIntent(turn.text) === "stop") {
          state = "none";
          askedTurn = null;
        } else {
          // The first caller turn after the question was not a yes.
          state = "none";
          askedTurn = null;
        }
      }
      const phrase = stopCallingIntent(turn.text);
      // biome-ignore lint/performance/noAwaitInLoops: each caller turn updates the stop-calling state in order
      const intent = await confirmStopCallingIntent(turn.text, phrase);
      if (intent === "stop") {
        state = "confirmed";
        askedTurn = null;
        ask = null;
        continue;
      }
      if (intent === "confirm") {
        state = "asked";
        askedTurn = turnIndex;
        ask = STOP_CALLING_CONFIRM_QUESTION;
      }
    }
    await saveStopCallingState(call.id, state, askedTurn);
    if (state !== "confirmed") {
      return { ask, stopped: false };
    }
  } else if (!(await callAllowsDoNotCall(call))) {
    return {
      ...(await requestStopCallingConfirmation(
        call.id,
        Math.max(0, (call.transcript?.length ?? 1) - 1)
      )),
      stopped: false,
    };
  } else if (call.stopCallingState !== "confirmed") {
    await saveStopCallingState(call.id, "confirmed", null);
  }
  const phone = call.direction === "inbound" ? call.fromNumber : call.toNumber;
  const already = phone ? await isDoNotCall(call.userId, phone) : false;
  if (phone && !already) {
    await addDoNotCall(call.userId, phone);
  }
  await markContactDoNotContact({ phone, userId: call.userId });
  await hangUpCall(call.id);
  if (!already) {
    await notifyOwner(
      call.userId,
      phone
        ? `A caller asked us to stop contacting ${phone}. The call was ended and future calls, chasers, and outreach to that contact are stopped.`
        : "A caller asked us to stop contacting them. The call was ended."
    );
  }
  return { ask: null, stopped: true };
}
