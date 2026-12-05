import "server-only";

import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  type VoiceAccount,
  type VoiceAgent,
  type VoiceCall,
  type VoiceMessage,
  type VoicePhoneNumber,
  type VoiceTurn,
  voiceAccount,
  voiceAgent,
  voiceCall,
  voicePhoneNumber,
} from "@/lib/db/schema";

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

export async function insertAgent(
  input: Omit<VoiceAgent, "createdAt" | "id" | "updatedAt">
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
  input: Omit<VoicePhoneNumber, "agentId" | "createdAt" | "id">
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
  direction: "inbound" | "outbound";
  fromNumber: string;
  phoneNumberId: string | null;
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
      transcript: sql`${voiceCall.transcript} || ${JSON.stringify(turns)}::json`,
    })
    .where(eq(voiceCall.id, callId));
}

export async function appendMessage(callId: string, message: VoiceMessage) {
  await db
    .update(voiceCall)
    .set({
      messages: sql`${voiceCall.messages} || ${JSON.stringify([message])}::json`,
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

// Outbound calls this business has placed since the given time, across agents.
export async function countRecentOutboundCalls(
  userId: string,
  since: Date
): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.userId, userId),
        eq(voiceCall.direction, "outbound"),
        gte(voiceCall.createdAt, since)
      )
    );
  return row?.count ?? 0;
}
