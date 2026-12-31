import { upsertMessage } from "@/lib/db/queries";
import { settleForgeCall } from "@/lib/forge/ledger";
import { decidePoll, type PollMessage, type TaskView } from "@/lib/forge/poll";
import { forgePollMessageId } from "@/lib/forge/poll-message";
import { pollMessageSchema, scheduleForgePoll } from "@/lib/forge/queue";
import { forgeEnabled, task } from "@/lib/forge/sdk";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";

// One poll of an async task, run by QStash. A task still running is scheduled
// again after the gateway's interval. A finished one is posted to its chat.
// Each run is a single small HTTP call, so no model runs here.
export const maxDuration = 60;

async function postToChat(message: PollMessage, text: string) {
  if (!message.chatId) {
    return;
  }
  await upsertMessage({
    message: {
      attachments: [],
      chatId: message.chatId,
      createdAt: new Date(),
      id: forgePollMessageId(message.callId),
      parts: [{ text: `**${message.label}**\n\n${text}`, type: "text" }],
      role: "assistant",
    },
  });
}

async function readView(callId: string, userId: string): Promise<TaskView> {
  try {
    const reply = await task(callId, userId);
    if (reply.ok && typeof reply.body === "object" && reply.body !== null) {
      return reply.body as TaskView;
    }
    const retryable = reply.status === 429 || reply.status >= 500;
    return {
      error: {
        message: `the gateway answered HTTP ${reply.status}`,
        retryable,
      },
      state: "error",
    };
  } catch (error) {
    return {
      error: {
        message: error instanceof Error ? error.message : "poll failed",
        retryable: true,
      },
      state: "error",
    };
  }
}

async function handler(request: Request) {
  const parsed = pollMessageSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    // A 200 stops QStash from retrying a request that can never succeed.
    return Response.json({ skipped: "invalid body" });
  }
  if (!forgeEnabled()) {
    return Response.json({ skipped: "forge is not configured" });
  }

  const message = parsed.data;
  const view = await readView(message.callId, message.userId);
  const decision = decidePoll(view, {
    attempt: message.attempt,
    elapsedSeconds: (Date.now() - message.startedAt) / 1000,
    maxWaitSeconds: message.maxWaitSeconds,
  });

  if (decision.kind === "wait") {
    await scheduleForgePoll(
      { ...message, attempt: message.attempt + 1 },
      decision.delaySeconds
    );
    return Response.json({ nextPollInSeconds: decision.delaySeconds });
  }

  await settleForgeCall(message.userId, message.callId);
  await postToChat(message, decision.message);
  return Response.json({ outcome: decision.outcome });
}

export const POST = verifyQStashAppRouter(handler);
