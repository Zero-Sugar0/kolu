import "server-only";

import { and, desc, eq, gte, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  type VoiceAccount,
  type VoiceAgent,
  type VoiceBrief,
  type VoiceCall,
  type VoiceMessage,
  type VoicePhoneNumber,
  type VoiceTurn,
  voiceAccount,
  voiceAgent,
  voiceBusiness,
  voiceCall,
  voiceDoNotCall,
  voicePhoneNumber,
} from "@/lib/db/schema";
import {
  type BusinessFacts,
  EMPTY_ADDRESS,
  EMPTY_BUSINESS,
} from "@/lib/voice/business";

// Addresses saved before the parts existed, or by the onboarding dialog, have only
// the one-line text. That text becomes the first line so nothing is hidden.
function addressPartsFrom(
  parts: BusinessFacts["addressParts"] | null,
  line: string
): BusinessFacts["addressParts"] {
  const filled = parts && Object.values(parts).some((value) => value?.trim());
  return filled ? parts : { ...EMPTY_ADDRESS, line1: line };
}

export async function getBusinessFacts(userId: string): Promise<BusinessFacts> {
  const [row] = await db
    .select()
    .from(voiceBusiness)
    .where(eq(voiceBusiness.userId, userId))
    .limit(1);
  if (!row) {
    return EMPTY_BUSINESS;
  }
  return {
    address: row.address,
    addressParts: addressPartsFrom(row.addressParts, row.address),
    currency: row.currency,
    description: row.description,
    domain: row.domain,
    hours: row.hours,
    industry: row.industry,
    name: row.name,
    policies: row.policies,
  };
}

export async function saveBusinessFacts(
  userId: string,
  facts: BusinessFacts
): Promise<BusinessFacts> {
  const updatedAt = new Date();
  await db
    .insert(voiceBusiness)
    .values({ ...facts, updatedAt, userId })
    .onConflictDoUpdate({
      set: { ...facts, updatedAt },
      target: voiceBusiness.userId,
    });
  return facts;
}

export async function getVoiceAccount(
  userId: string
): Promise<VoiceAccount | undefined> {
  const [row] = await db
    .select()
    .from(voiceAccount)
    .where(eq(voiceAccount.userId, userId))
    .limit(1);
  return row;
}

export async function insertVoiceAccount(input: {
  twilioAccountSid: string;
  twilioAuthTokenEnc: string;
  userId: string;
}): Promise<void> {
  await db.insert(voiceAccount).values(input).onConflictDoNothing();
}

export function listAgents(userId: string): Promise<VoiceAgent[]> {
  return db
    .select()
    .from(voiceAgent)
    .where(eq(voiceAgent.userId, userId))
    .orderBy(desc(voiceAgent.createdAt));
}

export async function getAgent(
  userId: string,
  agentId: string
): Promise<VoiceAgent | undefined> {
  const [row] = await db
    .select()
    .from(voiceAgent)
    .where(and(eq(voiceAgent.id, agentId), eq(voiceAgent.userId, userId)))
    .limit(1);
  return row;
}

export async function getAgentById(
  agentId: string
): Promise<VoiceAgent | undefined> {
  const [row] = await db
    .select()
    .from(voiceAgent)
    .where(eq(voiceAgent.id, agentId))
    .limit(1);
  return row;
}

// The business details live on the owner's profile now, so the old per-agent
// columns are left to their defaults.
export async function insertAgent(
  input: Omit<
    VoiceAgent,
    "businessDescription" | "businessName" | "createdAt" | "id" | "updatedAt"
  >
): Promise<VoiceAgent> {
  const [row] = await db.insert(voiceAgent).values(input).returning();
  if (!row) {
    throw new Error("Agent was not saved");
  }
  return row;
}

export async function updateAgent(
  userId: string,
  agentId: string,
  patch: Partial<Omit<VoiceAgent, "createdAt" | "id" | "userId">>
): Promise<VoiceAgent | undefined> {
  const [row] = await db
    .update(voiceAgent)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(voiceAgent.id, agentId), eq(voiceAgent.userId, userId)))
    .returning();
  return row;
}

export function listPhoneNumbers(userId: string): Promise<VoicePhoneNumber[]> {
  return db
    .select()
    .from(voicePhoneNumber)
    .where(eq(voicePhoneNumber.userId, userId))
    .orderBy(desc(voicePhoneNumber.createdAt));
}

export async function getPhoneNumber(
  userId: string,
  numberId: string
): Promise<VoicePhoneNumber | undefined> {
  const [row] = await db
    .select()
    .from(voicePhoneNumber)
    .where(
      and(
        eq(voicePhoneNumber.id, numberId),
        eq(voicePhoneNumber.userId, userId)
      )
    )
    .limit(1);
  return row;
}

export async function findNumberByE164(
  e164: string
): Promise<VoicePhoneNumber | undefined> {
  const [row] = await db
    .select()
    .from(voicePhoneNumber)
    .where(eq(voicePhoneNumber.e164, e164))
    .limit(1);
  return row;
}

export async function insertPhoneNumber(
  input: Omit<VoicePhoneNumber, "agentId" | "createdAt" | "id" | "lapsedSince">
): Promise<VoicePhoneNumber> {
  const [row] = await db.insert(voicePhoneNumber).values(input).returning();
  if (!row) {
    throw new Error("Number was not saved");
  }
  return row;
}

export async function setPhoneNumberAgent(
  userId: string,
  numberId: string,
  agentId: string | null
): Promise<VoicePhoneNumber | undefined> {
  const [row] = await db
    .update(voicePhoneNumber)
    .set({ agentId })
    .where(
      and(
        eq(voicePhoneNumber.id, numberId),
        eq(voicePhoneNumber.userId, userId)
      )
    )
    .returning();
  return row;
}

export async function deletePhoneNumber(userId: string, numberId: string) {
  await db
    .delete(voicePhoneNumber)
    .where(
      and(
        eq(voicePhoneNumber.id, numberId),
        eq(voicePhoneNumber.userId, userId)
      )
    );
}

export function listCalls(userId: string, limit = 50): Promise<VoiceCall[]> {
  return db
    .select()
    .from(voiceCall)
    .where(eq(voiceCall.userId, userId))
    .orderBy(desc(voiceCall.startedAt))
    .limit(Math.min(limit, 100));
}

export async function getCall(
  userId: string,
  callId: string
): Promise<VoiceCall | undefined> {
  const [row] = await db
    .select()
    .from(voiceCall)
    .where(and(eq(voiceCall.id, callId), eq(voiceCall.userId, userId)))
    .limit(1);
  return row;
}

export async function getCallById(
  callId: string
): Promise<VoiceCall | undefined> {
  const [row] = await db
    .select()
    .from(voiceCall)
    .where(eq(voiceCall.id, callId))
    .limit(1);
  return row;
}

export async function findCallByTwilioSid(
  twilioSid: string
): Promise<VoiceCall | undefined> {
  const [row] = await db
    .select()
    .from(voiceCall)
    .where(eq(voiceCall.twilioSid, twilioSid))
    .limit(1);
  return row;
}

export async function insertCall(input: {
  agentId: string | null;
  brief?: VoiceBrief | null;
  direction: "inbound" | "outbound";
  endedReason?: string | null;
  fromNumber: string;
  phoneNumberId: string | null;
  purpose?: string | null;
  retryCount?: number;
  retryOfId?: string | null;
  status: VoiceCall["status"];
  toNumber: string;
  twilioSid: string | null;
  userId: string;
}): Promise<VoiceCall> {
  const [row] = await db.insert(voiceCall).values(input).returning();
  if (!row) {
    throw new Error("Call was not saved");
  }
  return row;
}

export async function setCallTwilioSid(callId: string, twilioSid: string) {
  await db.update(voiceCall).set({ twilioSid }).where(eq(voiceCall.id, callId));
}

// Takes a call for its media stream, once. The update only matches a call nobody has
// claimed yet, that is still open, and that started after `notBefore`. Postgres does the
// check, so two bridge instances cannot both take the same call.
export async function claimVoiceCall(
  callId: string,
  notBefore: Date
): Promise<VoiceCall | null> {
  const [row] = await db
    .update(voiceCall)
    .set({ claimedAt: new Date() })
    .where(
      and(
        eq(voiceCall.id, callId),
        isNull(voiceCall.claimedAt),
        gte(voiceCall.startedAt, notBefore),
        inArray(voiceCall.status, ["queued", "in_progress"])
      )
    )
    .returning();
  return row ?? null;
}

export async function markCallInProgress(callId: string) {
  await db
    .update(voiceCall)
    .set({ status: "in_progress" })
    .where(eq(voiceCall.id, callId));
}

export async function markCallFailed(callId: string) {
  await db
    .update(voiceCall)
    .set({ endedAt: new Date(), status: "failed" })
    .where(eq(voiceCall.id, callId));
}

export async function appendTurns(callId: string, turns: VoiceTurn[]) {
  await db
    .update(voiceCall)
    .set({
      // json has no || operator in Postgres, so join as jsonb and cast back.
      transcript: sql`((${voiceCall.transcript})::jsonb || ${JSON.stringify(turns)}::jsonb)::json`,
    })
    .where(eq(voiceCall.id, callId));
}

export async function appendMessage(callId: string, message: VoiceMessage) {
  await db
    .update(voiceCall)
    .set({
      messages: sql`((${voiceCall.messages})::jsonb || ${JSON.stringify([message])}::jsonb)::json`,
    })
    .where(eq(voiceCall.id, callId));
}

export async function finishCall(
  callId: string,
  input: { durationSeconds: number; endedReason: string }
) {
  await db
    .update(voiceCall)
    .set({
      durationSeconds: input.durationSeconds,
      endedAt: new Date(),
      endedReason: input.endedReason.slice(0, 60),
      status: "completed",
    })
    .where(eq(voiceCall.id, callId));
}

// Ends a call that is still open without touching a duration already stored.
export async function markCallEnded(callId: string, endedReason: string) {
  await db
    .update(voiceCall)
    .set({
      endedAt: new Date(),
      endedReason: endedReason.slice(0, 60),
      status: "completed",
    })
    .where(
      and(
        eq(voiceCall.id, callId),
        inArray(voiceCall.status, ["queued", "in_progress"])
      )
    );
}

// Stores a connected duration once. A repeated end, from the bridge or from
// Twilio, does not overwrite it and must not be billed again. Status is left
// to the caller, so a busy or unanswered call is not marked completed.
export async function claimCallDuration(
  callId: string,
  durationSeconds: number
): Promise<boolean> {
  if (!(durationSeconds > 0)) {
    return false;
  }
  const updated = await db
    .update(voiceCall)
    .set({ durationSeconds })
    .where(
      and(
        eq(voiceCall.id, callId),
        or(isNull(voiceCall.durationSeconds), eq(voiceCall.durationSeconds, 0))
      )
    )
    .returning({ id: voiceCall.id });
  return updated.length > 0;
}

// Counts this business's outbound calls. Refused attempts (status "failed" with a
// reason) do not count toward the limits. Only the calls that were placed do.
export async function countOutboundCalls(
  userId: string,
  input: { since?: Date; to?: string; openOnly?: boolean }
): Promise<number> {
  const conditions = [
    eq(voiceCall.userId, userId),
    eq(voiceCall.direction, "outbound"),
    ne(voiceCall.status, "failed"),
  ];
  if (input.since) {
    conditions.push(gte(voiceCall.createdAt, input.since));
  }
  if (input.to) {
    conditions.push(eq(voiceCall.toNumber, input.to));
  }
  if (input.openOnly) {
    conditions.push(inArray(voiceCall.status, ["queued", "in_progress"]));
  }
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(voiceCall)
    .where(and(...conditions));
  return row?.count ?? 0;
}

export async function isDoNotCall(
  userId: string,
  e164: string
): Promise<boolean> {
  const [row] = await db
    .select({ id: voiceDoNotCall.id })
    .from(voiceDoNotCall)
    .where(
      and(eq(voiceDoNotCall.userId, userId), eq(voiceDoNotCall.e164, e164))
    )
    .limit(1);
  return Boolean(row);
}

export function listDoNotCall(
  userId: string
): Promise<{ e164: string; id: string }[]> {
  return db
    .select({ e164: voiceDoNotCall.e164, id: voiceDoNotCall.id })
    .from(voiceDoNotCall)
    .where(eq(voiceDoNotCall.userId, userId))
    .orderBy(desc(voiceDoNotCall.createdAt));
}

export async function addDoNotCall(userId: string, e164: string) {
  await db
    .insert(voiceDoNotCall)
    .values({ e164, userId })
    .onConflictDoNothing();
}

export async function removeDoNotCall(userId: string, id: string) {
  await db
    .delete(voiceDoNotCall)
    .where(and(eq(voiceDoNotCall.id, id), eq(voiceDoNotCall.userId, userId)));
}

// Records what the status callback reported. A call that already ended is left
// alone, so a late or repeated callback changes nothing.
export async function applyCallStatus(
  callId: string,
  input: { status: VoiceCall["status"]; endedReason: string }
): Promise<boolean> {
  const updated = await db
    .update(voiceCall)
    .set({
      endedAt: new Date(),
      endedReason: input.endedReason.slice(0, 60),
      status: input.status,
    })
    .where(
      and(
        eq(voiceCall.id, callId),
        inArray(voiceCall.status, ["queued", "in_progress"])
      )
    )
    .returning({ id: voiceCall.id });
  return updated.length > 0;
}

export async function getVoiceAccountBySid(accountSid: string) {
  const [row] = await db
    .select()
    .from(voiceAccount)
    .where(eq(voiceAccount.twilioAccountSid, accountSid))
    .limit(1);
  return row;
}

export async function deleteVoiceAccount(userId: string) {
  await db.delete(voiceAccount).where(eq(voiceAccount.userId, userId));
}

// Removes an agent by name. Calls that used it keep their records (the link is cleared).
export async function deleteAgentNamed(userId: string, name: string) {
  await db
    .delete(voiceAgent)
    .where(and(eq(voiceAgent.userId, userId), eq(voiceAgent.name, name)));
}
