import "server-only";

import { Client } from "@upstash/qstash";
import { eq } from "drizzle-orm";
import type { ParsedTriggerEvent } from "@/lib/agent-events/parse";
import { db } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";

let qstash: Client | undefined;

function getQStash() {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  qstash ??= new Client({ token: process.env.QSTASH_TOKEN });
  return qstash;
}

function getWorkerUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!host) {
    throw new Error("VERCEL_PROJECT_PRODUCTION_URL is not set");
  }
  return `https://${host}/api/agent/event`;
}

// Stores a trigger event once and queues the agent run. A repeated delivery
// of the same Composio message finds the row and does nothing.
export async function queueTriggerEvent(event: ParsedTriggerEvent) {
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
    return { duplicate: true as const };
  }

  const response = await getQStash().publishJSON({
    body: { eventId: event.id },
    deduplicationId: event.id,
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
  return { duplicate: false as const };
}
