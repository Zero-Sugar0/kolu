import "server-only";

import { Client } from "@upstash/qstash";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { eventPassesFilters } from "@/lib/agent-events/filters";
import type { ParsedTriggerEvent } from "@/lib/agent-events/parse";
import { getPublicWebhookUrl } from "@/lib/app-events";
import { db } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";
import { qstashDeduplicationId, qstashId } from "@/lib/qstash/ids";
import { dispatchTriggerRecipes } from "@/lib/recipes/dispatch";
import { alertOwnerFailure } from "@/lib/recovery/alerts";
import { recordBackgroundFailure } from "@/lib/recovery/failures";

let qstash: Client | undefined;

// A trigger event is tried this many times before it stays failed.
export const MAX_EVENT_ATTEMPTS = 5;
// A pending, queued or failed event that has not moved for this long is queued
// again by the sweeper. Shorter than the claim window in the worker route so a
// retry never overlaps a run that is still starting.
export const SWEEP_AFTER_MS = 10 * 60 * 1000;
// A processing row that has not moved for this long is treated as stuck.
export const STALE_PROCESSING_MS = 20 * 60 * 1000;
const SWEEP_BATCH = 50;

function getQStash() {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  qstash ??= new Client({ token: process.env.QSTASH_TOKEN });
  return qstash;
}

function getWorkerUrl() {
  const webhookUrl = getPublicWebhookUrl();
  if (!webhookUrl) {
    throw new Error("A public HTTPS webhook URL is not configured.");
  }
  const workerUrl = new URL(webhookUrl);
  workerUrl.pathname = workerUrl.pathname.replace(
    /\/api\/webhooks\/composio$/,
    "/api/agent/event"
  );
  return workerUrl.toString();
}

// Stores a trigger event once and queues the agent run. A repeated delivery
// of the same Composio message finds the row and does nothing.
export async function queueTriggerEvent(event: ParsedTriggerEvent) {
  const allowed = await eventPassesFilters({
    data: event.data,
    triggerSlug: event.triggerSlug,
    userId: event.userId,
  });
  if (!allowed) {
    await db
      .insert(composioTriggerEvent)
      .values({
        id: event.id,
        payload: event.payload,
        result: "Filtered before the automation ran.",
        status: "halted",
        triggerSlug: event.triggerSlug,
        userId: event.userId,
      })
      .onConflictDoNothing();
    return { duplicate: false as const, filtered: true as const };
  }

  const inserted = await db
    .insert(composioTriggerEvent)
    .values({
      id: event.id,
      payload: event.payload,
      status: "pending",
      triggerSlug: event.triggerSlug,
      userId: event.userId,
    })
    .onConflictDoNothing()
    .returning({ id: composioTriggerEvent.id });

  if (inserted.length === 0) {
    const [existing] = await db
      .select({ status: composioTriggerEvent.status })
      .from(composioTriggerEvent)
      .where(eq(composioTriggerEvent.id, event.id))
      .limit(1);
    if (existing?.status !== "pending") {
      return { duplicate: true as const };
    }
  }

  const response = await getQStash().publishJSON({
    body: { eventId: event.id },
    deduplicationId: qstashId(event.id),
    url: getWorkerUrl(),
  });
  await db
    .update(composioTriggerEvent)
    .set({
      qstashMessageId: response.messageId,
      status: "queued",
      updatedAt: new Date(),
    })
    .where(eq(composioTriggerEvent.id, event.id));
  await dispatchTriggerRecipes({
    eventId: event.id,
    triggerSlug: event.triggerSlug,
    userId: event.userId,
  }).catch((error: unknown) => {
    console.error("[agent-event] recipe dispatch failed", {
      error,
      eventId: event.id,
    });
  });
  return { duplicate: false as const, filtered: false as const };
}

// Queues again the events that stopped moving: a pending row whose publish
// never happened, a queued row whose QStash message was lost, or a failed row
// with attempts left. The worker route claims each row, so a re-queued event
// that is already running is skipped, not run twice.
export async function requeueStaleTriggerEvents(now = new Date()) {
  const staleBefore = new Date(now.getTime() - SWEEP_AFTER_MS);
  const processingBefore = new Date(now.getTime() - STALE_PROCESSING_MS);

  const exhausted = await db
    .select({
      attempts: composioTriggerEvent.attempts,
      error: composioTriggerEvent.error,
      id: composioTriggerEvent.id,
      userId: composioTriggerEvent.userId,
    })
    .from(composioTriggerEvent)
    .where(
      and(
        or(
          eq(composioTriggerEvent.status, "failed"),
          eq(composioTriggerEvent.status, "processing")
        ),
        sql`${composioTriggerEvent.attempts} >= ${MAX_EVENT_ATTEMPTS}`,
        sql`${composioTriggerEvent.deadLetteredAt} is null`
      )
    )
    .limit(SWEEP_BATCH);

  await Promise.all(
    exhausted.map(async (row) => {
      await db
        .update(composioTriggerEvent)
        .set({
          deadLetteredAt: now,
          status: "failed",
          updatedAt: now,
        })
        .where(eq(composioTriggerEvent.id, row.id));
      await recordBackgroundFailure({
        attempts: row.attempts,
        error: row.error ?? "Event retries exhausted.",
        source: "event",
        sourceId: row.id,
        userId: row.userId,
      });
      await alertOwnerFailure({
        critical: true,
        source: "event",
        text: `An app event stopped after ${row.attempts} attempts.`,
        userId: row.userId,
      });
    })
  );

  const rows = await db
    .select({
      attempts: composioTriggerEvent.attempts,
      id: composioTriggerEvent.id,
    })
    .from(composioTriggerEvent)
    .where(
      and(
        or(
          eq(composioTriggerEvent.status, "pending"),
          eq(composioTriggerEvent.status, "queued"),
          eq(composioTriggerEvent.status, "failed"),
          and(
            eq(composioTriggerEvent.status, "processing"),
            lt(composioTriggerEvent.updatedAt, processingBefore)
          )
        ),
        lt(composioTriggerEvent.updatedAt, staleBefore),
        lt(composioTriggerEvent.attempts, MAX_EVENT_ATTEMPTS)
      )
    )
    .limit(SWEEP_BATCH);

  const results = await Promise.allSettled(
    rows.map(async (row) => {
      const response = await getQStash().publishJSON({
        body: { eventId: row.id },
        deduplicationId: qstashDeduplicationId(
          row.id,
          row.attempts,
          Math.floor(now.getTime() / SWEEP_AFTER_MS)
        ),
        url: getWorkerUrl(),
      });
      await db
        .update(composioTriggerEvent)
        .set({
          qstashMessageId: response.messageId,
          status: "queued",
          updatedAt: now,
        })
        .where(eq(composioTriggerEvent.id, row.id));
    })
  );
  const requeued = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.length - requeued;
  for (const [index, result] of results.entries()) {
    if (result.status === "rejected") {
      console.error("[agent-event] sweep could not queue event", {
        error: result.reason,
        eventId: rows[index]?.id,
      });
    }
  }
  return { checked: rows.length, failed, requeued };
}
