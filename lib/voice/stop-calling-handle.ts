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
  pendingStopCallingAnswer,
  STOP_CALLING_CONFIRM_QUESTION,
  STOP_CALLING_PENDING_NOTE,
  type StopCallingIntent,
  stopCallingIntent,
  stopCallingUtterance,
  turnsStopCallingIntent,
  userTurns,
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

async function setConfirmPending(callId: string, pending: number) {
  await db
    .update(voiceCall)
    .set({ stopCallingConfirmPending: pending })
    .where(eq(voiceCall.id, callId));
}

export function callAllowsDoNotCall(call: {
  stopCallingConfirmPending: number;
  transcript: { role?: unknown; text?: unknown }[];
}): boolean {
  if (turnsStopCallingIntent(call.transcript) === "stop") {
    return true;
  }
  let asked = call.stopCallingConfirmPending > 0;
  for (const text of userTurns(call.transcript)) {
    if (stopCallingIntent(text) === "confirm") {
      asked = true;
      continue;
    }
    if (asked && pendingStopCallingAnswer(text) === "stop") {
      return true;
    }
  }
  return false;
}

export async function requestStopCallingConfirmation(callId: string) {
  await setConfirmPending(callId, 2);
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
    const spokenTurns = userTurns(input.turns);
    if (call.stopCallingConfirmPending > 0) {
      // Assistant-only batches do not repeat the question.
      if (spokenTurns.length === 0) {
        return { ask: null, stopped: false };
      }
      let pending = call.stopCallingConfirmPending;
      let stopped = false;
      for (const spoken of spokenTurns) {
        const answer = pendingStopCallingAnswer(spoken);
        if (answer === "stop") {
          stopped = true;
          break;
        }
        if (answer === "no") {
          pending = 0;
          break;
        }
        pending -= 1;
        if (pending <= 0) {
          break;
        }
      }
      await setConfirmPending(call.id, stopped ? 0 : Math.max(pending, 0));
      if (!stopped) {
        return { ask: null, stopped: false };
      }
    } else {
      const phrase = turnsStopCallingIntent(input.turns);
      const intent = await confirmStopCallingIntent(
        stopCallingUtterance(input.turns),
        phrase
      );
      if (intent === "confirm") {
        await setConfirmPending(call.id, 2);
        return { ask: STOP_CALLING_CONFIRM_QUESTION, stopped: false };
      }
      if (intent !== "stop") {
        return { ask: null, stopped: false };
      }
    }
  } else if (!callAllowsDoNotCall(call)) {
    await setConfirmPending(call.id, 2);
    return { ask: STOP_CALLING_CONFIRM_QUESTION, stopped: false };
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
