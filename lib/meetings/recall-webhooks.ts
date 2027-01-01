import "server-only";

import { Client } from "@upstash/qstash";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { recallWebhookEvent } from "@/lib/db/schema";
import { processCalendarWebhook } from "@/lib/meetings/calendar";
import { processRecallEvent } from "@/lib/meetings/recall";
import {
  isLiveRecallEvent,
  recallEventAlreadySettled,
  recallEventClaimable,
} from "@/lib/meetings/recall-webhook-claim";
import { qstashId } from "@/lib/qstash/ids";
import { configuredQstashWorkerOrigin } from "@/lib/qstash/origin";

let qstash: Client | undefined;

function getQStash() {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  qstash ??= new Client({ token: process.env.QSTASH_TOKEN });
  return qstash;
}

function getWorkerUrl() {
  const worker = configuredQstashWorkerOrigin();
  if (worker) {
    return `${worker}/api/webhooks/recall/worker`;
  }
  const baseUrl = process.env.PUBLIC_API_BASE_URL?.replace(/\/$/, "");
  if (!baseUrl) {
    throw new Error("PUBLIC_API_BASE_URL is required for Recall webhooks.");
  }
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" || url.hostname === "localhost") {
    throw new Error("PUBLIC_API_BASE_URL must be a public HTTPS URL.");
  }
  return `${url.origin}/api/webhooks/recall/worker`;
}

async function readRecallWebhook(eventId: string) {
  const [row] = await db
    .select()
    .from(recallWebhookEvent)
    .where(eq(recallWebhookEvent.id, eventId))
    .limit(1);
  return row;
}

export async function persistRecallWebhook(
  eventId: string,
  payload: Record<string, unknown>
) {
  await db
    .insert(recallWebhookEvent)
    .values({ id: eventId, payload, status: "pending" })
    .onConflictDoNothing({ target: recallWebhookEvent.id });

  const row = await readRecallWebhook(eventId);
  if (!row) {
    throw new Error("Recall webhook could not be persisted.");
  }
  return row;
}

/**
 * Persist first, then publish. The Recall route returns 2xx only after this
 * handoff. If publishing fails, the pending inbox row stays and the route
 * returns 503 so Recall retries. The QStash worker is the durable fallback
 * when later background processing dies. Railway still receives the worker
 * URL when QSTASH_WORKER_BASE_URL is set.
 */
export async function enqueueRecallWebhook(
  eventId: string,
  payload: Record<string, unknown>
) {
  const row = await persistRecallWebhook(eventId, payload);
  if (recallEventAlreadySettled(row.status)) {
    return;
  }
  // A duplicate delivery of work that is already queued or in flight is
  // already durable. Do not publish again and do not fail the webhook.
  if (row.status === "queued" || row.status === "processing") {
    return;
  }

  const response = await getQStash().publishJSON({
    body: { eventId },
    deduplicationId: qstashId(eventId),
    retries: 8,
    retryDelay: "pow(2, retried) * 1000",
    url: getWorkerUrl(),
  });

  await db
    .update(recallWebhookEvent)
    .set({
      error: null,
      qstashMessageId: response.messageId,
      status: "queued",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(recallWebhookEvent.id, eventId),
        eq(recallWebhookEvent.status, "pending")
      )
    );
}

async function claimRecallWebhook(eventId: string) {
  const existing = await readRecallWebhook(eventId);
  if (!existing) {
    throw new Error("Recall webhook could not be persisted.");
  }
  if (recallEventAlreadySettled(existing.status)) {
    return null;
  }
  const now = new Date();
  if (!recallEventClaimable(existing.status, existing.updatedAt, now)) {
    return null;
  }

  const staleBefore = new Date(now.getTime() - 2 * 60 * 1000);
  const [claimed] = await db
    .update(recallWebhookEvent)
    .set({
      attempts: sql`${recallWebhookEvent.attempts} + 1`,
      status: "processing",
      updatedAt: now,
    })
    .where(
      and(
        eq(recallWebhookEvent.id, eventId),
        or(
          eq(recallWebhookEvent.status, "pending"),
          eq(recallWebhookEvent.status, "queued"),
          and(
            eq(recallWebhookEvent.status, "processing"),
            lt(recallWebhookEvent.updatedAt, staleBefore)
          )
        )
      )
    )
    .returning();

  return claimed ?? null;
}

async function markRecallWebhook(
  eventId: string,
  status: "pending" | "processed",
  error: string | null
) {
  await db
    .update(recallWebhookEvent)
    .set({
      error,
      status,
      updatedAt: new Date(),
    })
    .where(eq(recallWebhookEvent.id, eventId));
}

/**
 * Process an event that was already persisted and queued. A duplicate that
 * finds the row processed, queued, or freshly processing returns without
 * throwing, so the caller can acknowledge it.
 */
export async function processRecallEventInline(
  eventId: string,
  payload: Record<string, unknown>
) {
  const claimed = await claimRecallWebhook(eventId);
  if (!claimed) {
    return;
  }

  try {
    const event = payload as Parameters<typeof processRecallEvent>[0] &
      Record<string, unknown>;
    if (
      event.event === "calendar.sync_events" ||
      event.event === "calendar.update"
    ) {
      await processCalendarWebhook(event);
    } else {
      await processRecallEvent(event, eventId);
    }
    await markRecallWebhook(eventId, "processed", null);
  } catch (error) {
    await markRecallWebhook(
      eventId,
      "pending",
      error instanceof Error ? error.message.slice(0, 2000) : "Unknown error"
    );
    throw error;
  }
}

function recallPayloadEvent(payload: Record<string, unknown>): string {
  return typeof payload.event === "string" && payload.event
    ? payload.event
    : "unknown";
}

/**
 * Accept a verified Recall webhook. Live transcript and chat are stored
 * before the route returns 200, which is the path that worked before the
 * Railway worker split. Other events are queued. If the preferred path
 * fails, the other path still runs so one bad hop does not drop the event.
 * A duplicate that is already stored or in flight returns without throwing.
 */
export async function acceptRecallWebhook(
  eventId: string,
  payload: Record<string, unknown>
): Promise<{ live: boolean; queued: boolean }> {
  const event = recallPayloadEvent(payload);
  const live = isLiveRecallEvent(payload.event);
  await persistRecallWebhook(eventId, payload);

  if (live) {
    try {
      await processRecallEventInline(eventId, payload);
      // Debug log kept for later. This fired on every live transcript, chat,
      // and participant event after it was stored.
      // console.info("[recall] accepted live event", { event, eventId });
      return { live: true, queued: false };
    } catch (error) {
      console.error("[recall] live event store failed; queueing fallback", {
        error,
        event,
        eventId,
      });
      await enqueueRecallWebhook(eventId, payload);
      return { live: true, queued: true };
    }
  }

  try {
    await enqueueRecallWebhook(eventId, payload);
    return { live: false, queued: true };
  } catch (error) {
    console.error("[recall] queue failed; processing inline", {
      error,
      event,
      eventId,
    });
    await processRecallEventInline(eventId, payload);
    return { live: false, queued: false };
  }
}
