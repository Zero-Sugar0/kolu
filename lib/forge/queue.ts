import "server-only";

import { Client } from "@upstash/qstash";
import { z } from "zod";
import type { PollMessage } from "@/lib/forge/poll";
import { qstashDeduplicationId } from "@/lib/qstash/ids";
import { configuredQstashWorkerOrigin } from "@/lib/qstash/origin";

// Polls of async tasks are scheduled in QStash, one message per attempt. Each
// message calls /api/forge/poll with only what that poll needs. QStash signs
// the call, and the route rejects anything it did not send.

export const pollMessageSchema = z.object({
  attempt: z.number().int().min(0),
  callId: z.string().min(1).max(120),
  chatId: z.string().max(120).optional(),
  label: z.string().min(1).max(120),
  maxWaitSeconds: z
    .number()
    .int()
    .positive()
    .max(24 * 60 * 60),
  startedAt: z.number().int().positive(),
  userId: z.string().min(1).max(200),
});

let client: Client | undefined;

function getClient() {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  client ??= new Client({ token: process.env.QSTASH_TOKEN });
  return client;
}

export function getPollUrl(): string {
  const worker = configuredQstashWorkerOrigin();
  if (worker) {
    return `${worker}/api/forge/poll`;
  }
  const base =
    process.env.PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null);
  if (!base) {
    throw new Error(
      "PUBLIC_API_BASE_URL or VERCEL_PROJECT_PRODUCTION_URL must be set"
    );
  }
  return `${base}/api/forge/poll`;
}

export async function scheduleForgePoll(
  message: PollMessage,
  delaySeconds: number
): Promise<string> {
  const response = await getClient().publishJSON({
    body: message,
    deduplicationId: qstashDeduplicationId(
      "forge",
      message.callId,
      message.attempt
    ),
    delay: delaySeconds,
    url: getPollUrl(),
  });
  return response.messageId;
}
