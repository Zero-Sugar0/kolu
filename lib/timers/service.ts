import "server-only";

import { Client } from "@upstash/qstash";
import { and, asc, eq, inArray, isNotNull, lt, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { type AgentTimer, agentTimer } from "@/lib/db/schema";
import { qstashId } from "@/lib/qstash/ids";
import {
  configuredQstashWorkerOrigin,
  destinationPath,
  qstashCallbackOrigin,
} from "@/lib/qstash/origin";
import {
  deriveTimerIdempotencyKey,
  timersMatchForDedupe,
} from "@/lib/timers/dedupe";

// Timers are scheduled in QStash and call back into /api/agent/callback with
// only the timer id. The callback loads the row and uses its stored userId,
// so the request body is never trusted for ownership.

export const MAX_DELAY_SECONDS = 7 * 24 * 60 * 60;
// A recurring fire that dies after claiming stays `firing`. After this lease a
// later delivery may reclaim it. The original firedAt is kept so a result that
// already posted is not sent again.
export const RECURRING_FIRE_LEASE_MS = 10 * 60 * 1000;

let qstash: Client | undefined;

function getQStash() {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  qstash ??= new Client({ token: process.env.QSTASH_TOKEN });
  return qstash;
}

export function getCallbackUrl() {
  const origin = qstashCallbackOrigin();
  if (!origin) {
    throw new Error(
      "QStash callback origin is not set. Set QSTASH_WORKER_BASE_URL to a public https origin."
    );
  }
  return `${origin}/api/agent/callback`;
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

type TimerPublish = (input: {
  delaySeconds: number;
  timerId: string;
}) => Promise<{ messageId: string }>;

let publishTimerForTests: TimerPublish | null = null;

export function setTimerPublishForTests(publish: TimerPublish | null) {
  publishTimerForTests = publish;
}

async function findTimerByKey(userId: string, idempotencyKey: string) {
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
  return existing ?? null;
}

async function findDuplicateTimer(input: {
  chatId?: string;
  fireAt: Date;
  kind: AgentTimer["kind"];
  label: string;
  payload: string;
  userId: string;
}) {
  const active = await db
    .select()
    .from(agentTimer)
    .where(
      and(
        eq(agentTimer.userId, input.userId),
        inArray(agentTimer.status, ["scheduling", "scheduled"])
      )
    );
  return (
    active.find((timer) =>
      timersMatchForDedupe(timer, {
        chatId: input.chatId,
        fireAt: input.fireAt,
        kind: input.kind,
        label: input.label,
        payload: input.payload,
      })
    ) ?? null
  );
}

async function publishTimer(timerId: string, delaySeconds: number) {
  if (publishTimerForTests) {
    return await publishTimerForTests({ delaySeconds, timerId });
  }
  return await getQStash().publishJSON({
    body: { timerId },
    deduplicationId: qstashId(timerId),
    delay: delaySeconds,
    url: getCallbackUrl(),
  });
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
  const fireAt = new Date(Date.now() + delaySeconds * 1000);
  const dedupeKey =
    idempotencyKey ??
    deriveTimerIdempotencyKey({
      chatId,
      delaySeconds,
      kind,
      label,
      payload,
      userId,
    });

  const existingByKey = await findTimerByKey(userId, dedupeKey);
  if (existingByKey) {
    return { created: false, timer: existingByKey };
  }

  if (!idempotencyKey) {
    const duplicate = await findDuplicateTimer({
      chatId,
      fireAt,
      kind,
      label,
      payload,
      userId,
    });
    if (duplicate) {
      return { created: false, timer: duplicate };
    }
  }

  let row: AgentTimer;
  try {
    const [inserted] = await db
      .insert(agentTimer)
      .values({
        chatId,
        fireAt,
        idempotencyKey: dedupeKey,
        kind,
        label,
        payload,
        status: "scheduling",
        userId,
      })
      .returning();
    row = inserted;
  } catch (error) {
    const raced = await findTimerByKey(userId, dedupeKey);
    if (raced) {
      return { created: false, timer: raced };
    }
    throw error;
  }

  try {
    const response = await publishTimer(row.id, delaySeconds);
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
  // Arm timers and follow-up checks are internal steps, so they are not listed.
  return db
    .select()
    .from(agentTimer)
    .where(
      includeFinished
        ? and(
            eq(agentTimer.userId, userId),
            ne(agentTimer.kind, "arm"),
            ne(agentTimer.kind, "followup")
          )
        : and(
            eq(agentTimer.userId, userId),
            active,
            ne(agentTimer.kind, "arm"),
            ne(agentTimer.kind, "followup")
          )
    )
    .orderBy(asc(agentTimer.fireAt))
    .limit(100);
}

// An arm timer whose worker died stays "firing". After this long a retry may
// take it again. The reminder itself is idempotent, so a late retry is safe.
export const ARM_TIMER_LEASE_MS = 3 * 60_000;

// Claims an arm timer. A live "firing" row is left alone; a stale one can be
// taken again so a crashed delivery is not stuck forever.
export async function claimArmTimer(
  timerId: string,
  now = new Date()
): Promise<AgentTimer | null> {
  const staleBefore = new Date(now.getTime() - ARM_TIMER_LEASE_MS);
  const [claimed] = await db
    .update(agentTimer)
    .set({
      attempts: sql`${agentTimer.attempts} + 1`,
      firedAt: now,
      status: "firing",
      updatedAt: now,
    })
    .where(
      and(
        eq(agentTimer.id, timerId),
        eq(agentTimer.kind, "arm"),
        or(
          eq(agentTimer.status, "scheduled"),
          and(
            eq(agentTimer.status, "firing"),
            lt(agentTimer.updatedAt, staleBefore)
          )
        )
      )
    )
    .returning();
  return claimed ?? null;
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

// Recurring timers stay scheduled between fires. Claim one delivery the same
// way as a one-time timer. A stale firing row can be reclaimed after the lease,
// keeping the original firedAt so a result that already posted is not repeated.
export async function claimRecurringTimer(
  timerId: string,
  now = new Date()
): Promise<AgentTimer | null> {
  const [claimed] = await db
    .update(agentTimer)
    .set({
      attempts: sql`${agentTimer.attempts} + 1`,
      firedAt: now,
      status: "firing",
      updatedAt: now,
    })
    .where(
      and(
        eq(agentTimer.id, timerId),
        isNotNull(agentTimer.cron),
        eq(agentTimer.status, "scheduled")
      )
    )
    .returning();
  if (claimed) {
    return claimed;
  }
  const leaseCutoff = new Date(now.getTime() - RECURRING_FIRE_LEASE_MS);
  const [reclaimed] = await db
    .update(agentTimer)
    .set({
      attempts: sql`${agentTimer.attempts} + 1`,
      status: "firing",
      updatedAt: now,
    })
    .where(
      and(
        eq(agentTimer.id, timerId),
        isNotNull(agentTimer.cron),
        eq(agentTimer.status, "firing"),
        lt(agentTimer.updatedAt, leaseCutoff)
      )
    )
    .returning();
  return reclaimed ?? null;
}

// Marks this fire as posted. Returns false when the same firedAt already went out.
export async function claimTimerDelivery(
  timerId: string,
  firedAt: Date
): Promise<boolean> {
  const claimed = await db
    .update(agentTimer)
    .set({ deliveredFiredAt: firedAt, updatedAt: new Date() })
    .where(
      and(
        eq(agentTimer.id, timerId),
        eq(agentTimer.firedAt, firedAt),
        or(
          sql`${agentTimer.deliveredFiredAt} IS NULL`,
          ne(agentTimer.deliveredFiredAt, firedAt)
        )
      )
    )
    .returning({ id: agentTimer.id });
  return claimed.length > 0;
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

// Reuses one follow-up timer row. A later nudge updates fire time and status
// instead of inserting another calendar reminder.
export async function rescheduleFollowupTimer(input: {
  delaySeconds: number;
  idempotencyKey: string;
  label: string;
  payload: string;
  userId: string;
}): Promise<{ timer: AgentTimer; created: boolean }> {
  const existing = await findTimerByKey(input.userId, input.idempotencyKey);
  if (
    existing &&
    (existing.status === "scheduled" || existing.status === "scheduling") &&
    existing.payload === input.payload
  ) {
    return { created: false, timer: existing };
  }
  if (!existing) {
    return scheduleTimer({
      delaySeconds: input.delaySeconds,
      idempotencyKey: input.idempotencyKey,
      kind: "followup",
      label: input.label,
      payload: input.payload,
      userId: input.userId,
    });
  }
  const fireAt = new Date(Date.now() + input.delaySeconds * 1000);
  await db
    .update(agentTimer)
    .set({
      error: null,
      fireAt,
      label: input.label,
      payload: input.payload,
      result: existing.result,
      status: "scheduling",
      updatedAt: new Date(),
    })
    .where(eq(agentTimer.id, existing.id));
  try {
    const response = await publishTimer(existing.id, input.delaySeconds);
    const [updated] = await db
      .update(agentTimer)
      .set({
        qstashMessageId: response.messageId,
        status: "scheduled",
        updatedAt: new Date(),
      })
      .where(eq(agentTimer.id, existing.id))
      .returning();
    return { created: false, timer: updated };
  } catch (error) {
    await db
      .update(agentTimer)
      .set({
        error: error instanceof Error ? error.message : "Scheduling failed",
        status: "failed",
        updatedAt: new Date(),
      })
      .where(eq(agentTimer.id, existing.id));
    throw error;
  }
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
    .where(and(eq(agentTimer.id, timerId), eq(agentTimer.status, "firing")));
}

// Recurring schedules return to scheduled after each run so the next cron
// tick can claim them. The claim already counted the attempt.
export async function recordRecurringRun(
  timerId: string,
  outcome: { result: string } | { error: string }
) {
  await db
    .update(agentTimer)
    .set({
      error: "error" in outcome ? outcome.error : null,
      result: "result" in outcome ? outcome.result : undefined,
      status: "scheduled",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(agentTimer.id, timerId),
        isNotNull(agentTimer.cron),
        eq(agentTimer.status, "firing")
      )
    );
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
