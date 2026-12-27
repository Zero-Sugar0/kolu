import "server-only";

import { Client } from "@upstash/qstash";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { type AgentTimer, agentTimer } from "@/lib/db/schema";
import { qstashId } from "@/lib/qstash/ids";
import {
  configuredQstashWorkerOrigin,
  destinationPath,
} from "@/lib/qstash/origin";

// Timers are scheduled in QStash and call back into /api/agent/callback with
// only the timer id. The callback loads the row and uses its stored userId,
// so the request body is never trusted for ownership.

export const MAX_DELAY_SECONDS = 7 * 24 * 60 * 60;

let qstash: Client | undefined;

function getQStash() {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  qstash ??= new Client({ token: process.env.QSTASH_TOKEN });
  return qstash;
}

export function getCallbackUrl() {
  const worker = configuredQstashWorkerOrigin();
  if (worker) {
    return `${worker}/api/agent/callback`;
  }
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!host) {
    throw new Error("VERCEL_PROJECT_PRODUCTION_URL is not set");
  }
  return `https://${host}/api/agent/callback`;
}

// Recurring timer schedules keep their QStash id. When the worker origin is
// set, a schedule that still points at Vercel is updated in place.
export async function retargetTimerCallbackSchedules() {
  const worker = configuredQstashWorkerOrigin();
  if (!(worker && process.env.QSTASH_TOKEN)) {
    return;
  }
  const destination = getCallbackUrl();
  const client = getQStash();
  const existing = await client.schedules.list();
  await Promise.all(
    existing
      .filter(
        (entry) =>
          destinationPath(entry.destination) === "/api/agent/callback" &&
          entry.destination !== destination
      )
      .map((entry) =>
        client.schedules.create({
          body: entry.body,
          cron: entry.cron,
          destination,
          headers: { "Content-Type": "application/json" },
          scheduleId: entry.scheduleId,
        })
      )
  );
}

export async function scheduleTimer({
  userId,
  chatId,
  label,
  payload,
  kind,
  delaySeconds,
  idempotencyKey,
}: {
  userId: string;
  chatId?: string;
  label: string;
  payload: string;
  kind: AgentTimer["kind"];
  delaySeconds: number;
  idempotencyKey?: string;
}): Promise<{ timer: AgentTimer; created: boolean }> {
  if (idempotencyKey) {
    const [existing] = await db
      .select()
      .from(agentTimer)
      .where(
        and(
          eq(agentTimer.userId, userId),
          eq(agentTimer.idempotencyKey, idempotencyKey)
        )
      )
      .limit(1);
    if (existing) {
      return { created: false, timer: existing };
    }
  }

  const fireAt = new Date(Date.now() + delaySeconds * 1000);
  const [row] = await db
    .insert(agentTimer)
    .values({
      chatId,
      fireAt,
      idempotencyKey,
      kind,
      label,
      payload,
      status: "scheduling",
      userId,
    })
    .returning();

  try {
    const response = await getQStash().publishJSON({
      body: { timerId: row.id },
      deduplicationId: qstashId(row.id),
      delay: delaySeconds,
      url: getCallbackUrl(),
    });
    const [updated] = await db
      .update(agentTimer)
      .set({
        qstashMessageId: response.messageId,
        status: "scheduled",
        updatedAt: new Date(),
      })
      .where(eq(agentTimer.id, row.id))
      .returning();
    return { created: true, timer: updated };
  } catch (error) {
    await db
      .update(agentTimer)
      .set({
        error: error instanceof Error ? error.message : "Scheduling failed",
        status: "failed",
        updatedAt: new Date(),
      })
      .where(eq(agentTimer.id, row.id));
    throw error;
  }
}

export async function scheduleRecurring({
  userId,
  chatId,
  label,
  payload,
  cron,
}: {
  userId: string;
  chatId?: string;
  label: string;
  payload: string;
  cron: string;
}): Promise<AgentTimer> {
  const [row] = await db
    .insert(agentTimer)
    .values({
      chatId,
      cron,
      kind: "check",
      label,
      payload,
      status: "scheduling",
      userId,
    })
    .returning();

  try {
    const { scheduleId } = await getQStash().schedules.create({
      body: JSON.stringify({ timerId: row.id }),
      cron,
      destination: getCallbackUrl(),
      headers: { "Content-Type": "application/json" },
    });
    const [updated] = await db
      .update(agentTimer)
      .set({ scheduleId, status: "scheduled", updatedAt: new Date() })
      .where(eq(agentTimer.id, row.id))
      .returning();
    return updated;
  } catch (error) {
    await db
      .update(agentTimer)
      .set({
        error: error instanceof Error ? error.message : "Scheduling failed",
        status: "failed",
        updatedAt: new Date(),
      })
      .where(eq(agentTimer.id, row.id));
    throw error;
  }
}

export async function cancelTimer({
  userId,
  timerId,
}: {
  userId: string;
  timerId: string;
}): Promise<AgentTimer | null> {
  const [row] = await db
    .select()
    .from(agentTimer)
    .where(and(eq(agentTimer.id, timerId), eq(agentTimer.userId, userId)))
    .limit(1);
  if (!row) {
    return null;
  }
  if (row.status === "done" || row.status === "cancelled") {
    return row;
  }

  // Stop the upstream schedule first. If QStash already delivered, the
  // callback sees the row is no longer "scheduled" and does nothing.
  if (row.scheduleId) {
    await getQStash().schedules.delete(row.scheduleId);
  } else if (row.qstashMessageId) {
    await getQStash()
      .messages.delete(row.qstashMessageId)
      .catch(() => {
        // Already delivered or expired; the status update below still applies.
      });
  }

  const [updated] = await db
    .update(agentTimer)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(and(eq(agentTimer.id, timerId), eq(agentTimer.userId, userId)))
    .returning();
  return updated;
}

export function listTimers({
  userId,
  includeFinished,
}: {
  userId: string;
  includeFinished: boolean;
}): Promise<AgentTimer[]> {
  const active = inArray(agentTimer.status, [
    "scheduling",
    "scheduled",
    "firing",
  ]);
  // Arm timers are internal calendar steps, so they are not listed as timers.
  return db
    .select()
    .from(agentTimer)
    .where(
      includeFinished
        ? and(eq(agentTimer.userId, userId), ne(agentTimer.kind, "arm"))
        : and(eq(agentTimer.userId, userId), active, ne(agentTimer.kind, "arm"))
    )
    .orderBy(asc(agentTimer.fireAt))
    .limit(100);
}

// Atomically moves a one-time timer from scheduled to firing. Only the first
// delivery wins; QStash retries and duplicates get nothing back.
export async function claimTimer(timerId: string): Promise<AgentTimer | null> {
  const [claimed] = await db
    .update(agentTimer)
    .set({
      attempts: sql`${agentTimer.attempts} + 1`,
      firedAt: new Date(),
      status: "firing",
      updatedAt: new Date(),
    })
    .where(and(eq(agentTimer.id, timerId), eq(agentTimer.status, "scheduled")))
    .returning();
  return claimed ?? null;
}

// Puts a one-time timer back on the queue after a retryable failure so QStash
// can deliver it again. The attempt count is kept.
export async function releaseTimerForRetry(timerId: string, error: string) {
  await db
    .update(agentTimer)
    .set({
      error: error.slice(0, 2000),
      status: "scheduled",
      updatedAt: new Date(),
    })
    .where(and(eq(agentTimer.id, timerId), eq(agentTimer.status, "firing")));
}

export async function deadLetterTimer(timerId: string, error: string) {
  await db
    .update(agentTimer)
    .set({
      deadLetteredAt: new Date(),
      error: error.slice(0, 2000),
      status: "failed",
      updatedAt: new Date(),
    })
    .where(eq(agentTimer.id, timerId));
}

export async function finishTimer(
  timerId: string,
  outcome:
    | { status: "done"; result: string }
    | { status: "failed"; error: string }
) {
  await db
    .update(agentTimer)
    .set({
      ...(outcome.status === "done"
        ? { error: null, result: outcome.result }
        : { error: outcome.error }),
      status: outcome.status,
      updatedAt: new Date(),
    })
    .where(eq(agentTimer.id, timerId));
}

// Recurring schedules keep their status; each run only updates the last
// result or error so the history shows what happened.
export async function recordRecurringRun(
  timerId: string,
  outcome: { result: string } | { error: string }
) {
  await db
    .update(agentTimer)
    .set({
      attempts: sql`${agentTimer.attempts} + 1`,
      error: "error" in outcome ? outcome.error : null,
      firedAt: new Date(),
      result: "result" in outcome ? outcome.result : undefined,
      updatedAt: new Date(),
    })
    .where(eq(agentTimer.id, timerId));
}

export async function getTimerById(
  timerId: string
): Promise<AgentTimer | null> {
  const [row] = await db
    .select()
    .from(agentTimer)
    .where(eq(agentTimer.id, timerId))
    .limit(1);
  return row ?? null;
}
