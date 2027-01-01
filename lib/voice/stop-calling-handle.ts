import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { autopilotLead, contact, contactIdentifier } from "@/lib/db/schema";
import { decryptSecret } from "@/lib/voice/crypto";
import { notifyOwner } from "@/lib/voice/notify";
import { turnsAskToStopCalling } from "@/lib/voice/stop-calling";
import {
  addDoNotCall,
  getCallById,
  getVoiceAccount,
  isDoNotCall,
} from "@/lib/voice/store";
import { updateLiveCall } from "@/lib/voice/twilio";

export async function markContactDoNotContact(input: {
  phone?: string | null;
  userId: string;
}): Promise<void> {
  if (!input.phone) {
    return;
  }
  const owners = await db
    .select({ contact })
    .from(contactIdentifier)
    .innerJoin(contact, eq(contact.id, contactIdentifier.contactId))
    .where(
      and(
        eq(contactIdentifier.userId, input.userId),
        eq(contactIdentifier.value, input.phone)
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
  await db
    .update(autopilotLead)
    .set({ status: "do_not_contact", updatedAt: new Date() })
    .where(
      and(
        eq(autopilotLead.userId, input.userId),
        sql`${autopilotLead.profile}::text LIKE ${`%${input.phone}%`}`
      )
    );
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

export async function handleStopCalling(input: {
  callId: string;
  turns?: { role?: unknown; text?: unknown }[];
}): Promise<boolean> {
  if (input.turns && !turnsAskToStopCalling(input.turns)) {
    return false;
  }
  const call = await getCallById(input.callId);
  if (!call) {
    return false;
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
  return true;
}
