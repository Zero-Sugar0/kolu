import "server-only";

import { Client } from "@upstash/qstash";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { recallWebhookEvent } from "@/lib/db/schema";
import { processRecallEvent } from "@/lib/meetings/recall";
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

/**
 * Persist first, then publish. If publishing fails, the pending inbox row is
 * retained and the Recall endpoint responds 503 so Recall retries delivery.
 */
export async function enqueueRecallWebhook(
  eventId: string,
  payload: Record<string, unknown>
) {
  await db
    .insert(recallWebhookEvent)
    .values({ id: eventId, payload, status: "pending" })
    .onConflictDoNothing({ target: recallWebhookEvent.id });

  const [row] = await db
    .select()
    .from(recallWebhookEvent)
    .where(eq(recallWebhookEvent.id, eventId))
    .limit(1);

  if (!row) {
    throw new Error("Recall webhook could not be persisted.");
  }
  if (row.status === "processed") {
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
    .where(eq(recallWebhookEvent.id, eventId));
}

/**
 * Transcript chunks and meeting chat use a synchronous fast path so live
 * meeting content does not wait for a QStash round trip. The payload is still
 * durably stored first; a failed fast-path attempt is handed to QStash before
 * returning 503.
 */
export async function processRecallEventInline(
  eventId: string,
  payload: Record<string, unknown>
) {
  await db
    .insert(recallWebhookEvent)
    .values({ id: eventId, payload, status: "pending" })
    .onConflictDoNothing({ target: recallWebhookEvent.id });

  const [existing] = await db
    .select()
    .from(recallWebhookEvent)
    .where(eq(recallWebhookEvent.id, eventId))
    .limit(1);

  if (!existing) {
    throw new Error("Recall transcript could not be persisted.");
  }
  if (existing.status === "processed" || existing.status === "queued") {
    return;
  }

  const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
  const [claimed] = await db
    .update(recallWebhookEvent)
    .set({
      attempts: sql`${recallWebhookEvent.attempts} + 1`,
      status: "processing",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(recallWebhookEvent.id, eventId),
        or(
          eq(recallWebhookEvent.status, "pending"),
          and(
            eq(recallWebhookEvent.status, "processing"),
            lt(recallWebhookEvent.updatedAt, staleBefore)
          )
        )
      )
    )
    .returning();

  if (!claimed) {
    throw new Error("Recall transcript is already being processed.");
  }

  try {
    await processRecallEvent(
      payload as Parameters<typeof processRecallEvent>[0],
      eventId
    );
    await db
      .update(recallWebhookEvent)
      .set({ error: null, status: "processed", updatedAt: new Date() })
      .where(eq(recallWebhookEvent.id, eventId));
  } catch (error) {
    await db
      .update(recallWebhookEvent)
      .set({
        error:
          error instanceof Error
            ? error.message.slice(0, 2000)
            : "Unknown error",
        status: "pending",
        updatedAt: new Date(),
      })
      .where(eq(recallWebhookEvent.id, eventId));

    // Durable fallback; the original webhook still returns a retryable 503.
    await enqueueRecallWebhook(eventId, payload);
    throw error;
  }
}
