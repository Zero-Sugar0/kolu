import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { type MeetingAgent, meetingAgent } from "@/lib/db/schema";
import type { MeetingAgentInput } from "@/lib/meetings/agent-input";

export function listMeetingAgents(userId: string): Promise<MeetingAgent[]> {
  return db
    .select()
    .from(meetingAgent)
    .where(eq(meetingAgent.userId, userId))
    .orderBy(asc(meetingAgent.createdAt));
}

export async function getMeetingAgent(
  userId: string,
  id: string
): Promise<MeetingAgent | undefined> {
  const [row] = await db
    .select()
    .from(meetingAgent)
    .where(and(eq(meetingAgent.id, id), eq(meetingAgent.userId, userId)))
    .limit(1);
  return row;
}

export async function insertMeetingAgent(
  userId: string,
  input: MeetingAgentInput
): Promise<MeetingAgent> {
  const [row] = await db
    .insert(meetingAgent)
    .values({ ...input, userId })
    .returning();
  return row;
}

export async function updateMeetingAgent(
  userId: string,
  id: string,
  input: MeetingAgentInput
): Promise<MeetingAgent | undefined> {
  const [row] = await db
    .update(meetingAgent)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(meetingAgent.id, id), eq(meetingAgent.userId, userId)))
    .returning();
  return row;
}

export async function deleteMeetingAgent(
  userId: string,
  id: string
): Promise<boolean> {
  const rows = await db
    .delete(meetingAgent)
    .where(and(eq(meetingAgent.id, id), eq(meetingAgent.userId, userId)))
    .returning({ id: meetingAgent.id });
  return rows.length > 0;
}
