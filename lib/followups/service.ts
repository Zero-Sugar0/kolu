import "server-only";

import { Client } from "@upstash/qstash";
import { and, eq, inArray, sql } from "drizzle-orm";
import { dailyCheckOrigin } from "@/lib/agent-runs/schedule";
import { db } from "@/lib/db/queries";
import { interactionFollowup, meeting, voiceCall } from "@/lib/db/schema";
import {
  callNeedsFollowup,
  FOLLOWUP_DELAY_SECONDS,
  type FollowupSource,
  followupKey,
  meetingNeedsFollowup,
} from "@/lib/followups/rules";

// A follow-up that keeps failing is marked failed after this many tries, so a broken
// job cannot retry forever.
export const MAX_FOLLOWUP_ATTEMPTS = 5;

let qstash: Client | undefined;

function getQStash() {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  qstash ??= new Client({ token: process.env.QSTASH_TOKEN });
  return qstash;
}

// Queues the follow-up for one finished interaction. It is queued at most once: a
// second trigger for the same meeting or call does nothing, unless the first attempt
// failed to schedule, in which case it is queued again.
export async function queueInteractionFollowup(
  userId: string,
  source: FollowupSource
): Promise<boolean> {
  const key = followupKey(source);
  const origin = dailyCheckOrigin();
  if (!(origin && process.env.QSTASH_TOKEN)) {
    console.error("[followup] scheduling is not configured", { key });
    return false;
  }

  const queued = await db
    .insert(interactionFollowup)
    .values({ key, status: "queued", userId })
    .onConflictDoUpdate({
      set: { error: null, status: "queued", updatedAt: new Date() },
      setWhere: eq(interactionFollowup.status, "failed"),
      target: interactionFollowup.key,
    })
    .returning({ key: interactionFollowup.key });
  if (queued.length === 0) {
    return false;
  }

  try {
    await getQStash().publishJSON({
      body: { key },
      deduplicationId: key,
      // Wait a few minutes so the transcript and the call record can finish.
      delay: FOLLOWUP_DELAY_SECONDS,
      retries: 5,
      retryDelay: "pow(2, retried) * 1000",
      url: `${origin}/api/agent/followup`,
    });
    return true;
  } catch (error) {
    console.error("[followup] could not schedule", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      key,
    });
    await db
      .update(interactionFollowup)
      .set({ error: "Could not schedule the follow-up.", status: "failed" })
      .where(eq(interactionFollowup.key, key));
    return false;
  }
}

// Moves a queued follow-up to running. Returns null when it is already running or
// finished, so a duplicate delivery does nothing.
export async function claimInteractionFollowup(key: string) {
  const [row] = await db
    .update(interactionFollowup)
    .set({
      attempts: sql`${interactionFollowup.attempts} + 1`,
      status: "running",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(interactionFollowup.key, key),
        inArray(interactionFollowup.status, ["queued"])
      )
    )
    .returning();
  return row ?? null;
}

// Reads the interaction and reports whether it is still due a follow-up. An
// interaction that changed since it was queued (for example a meeting that was
// reopened) is not followed up.
async function stillDue(userId: string, key: string): Promise<boolean> {
  const [kind, id] = key.split(":") as ["meeting" | "call", string];
  if (kind === "meeting") {
    const [row] = await db
      .select({ status: meeting.status, transcript: meeting.transcript })
      .from(meeting)
      .where(and(eq(meeting.id, id), eq(meeting.userId, userId)))
      .limit(1);
    if (!row) {
      return false;
    }
    const transcriptLines = Array.isArray(row.transcript)
      ? row.transcript.length
      : 0;
    return meetingNeedsFollowup({ status: row.status, transcriptLines });
  }
  if (kind === "call") {
    const [row] = await db
      .select({
        durationSeconds: voiceCall.durationSeconds,
        status: voiceCall.status,
      })
      .from(voiceCall)
      .where(and(eq(voiceCall.id, id), eq(voiceCall.userId, userId)))
      .limit(1);
    if (!row) {
      return false;
    }
    return callNeedsFollowup({
      durationSeconds: row.durationSeconds ?? 0,
      status: row.status,
    });
  }
  return false;
}

// Runs one queued follow-up. A failure puts it back to queued, so the queue's retry
// can claim it again, until the attempt limit is reached.
export async function runInteractionFollowup(
  key: string
): Promise<"done" | "skipped"> {
  const row = await claimInteractionFollowup(key);
  if (!row) {
    return "skipped";
  }
  try {
    const due = await stillDue(row.userId, key);
    // The planning and actions step is added in the next change. Until then a due
    // follow-up is recorded as done, so nothing is left queued.
    await db
      .update(interactionFollowup)
      .set({
        error: due ? null : "The meeting or call is no longer due.",
        status: "done",
        updatedAt: new Date(),
      })
      .where(eq(interactionFollowup.key, key));
    return "done";
  } catch (error) {
    const exhausted = row.attempts >= MAX_FOLLOWUP_ATTEMPTS;
    await db
      .update(interactionFollowup)
      .set({
        error: error instanceof Error ? error.message : "Follow-up failed.",
        status: exhausted ? "failed" : "queued",
        updatedAt: new Date(),
      })
      .where(eq(interactionFollowup.key, key));
    throw error;
  }
}

// For the webhooks: queues the follow-up, but never throws, so a scheduling problem
// cannot make the webhook that finished the meeting or call fail and retry.
export async function queueFollowupQuietly(
  userId: string,
  source: FollowupSource
): Promise<void> {
  try {
    await queueInteractionFollowup(userId, source);
  } catch (error) {
    console.error("[followup] could not queue", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      key: followupKey(source),
    });
  }
}
