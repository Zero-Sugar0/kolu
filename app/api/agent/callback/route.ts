import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { generateText, stepCountIs } from "ai";
import { z } from "zod";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { toolPoolPrompt } from "@/lib/ai/prompts";
import { getLanguageModel } from "@/lib/ai/providers";
import {
  poolPrepareStep,
  toolHintsPrompt,
  withToolFinder,
} from "@/lib/ai/tool-pool";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { externalAgentTools } from "@/lib/ai/tools/agent-toolkit";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { armCalendarReminder } from "@/lib/calendar/service";
import { postToOwnerChannel } from "@/lib/channels/owner-notify";
import { saveMessages } from "@/lib/db/queries";
import type { AgentTimer } from "@/lib/db/schema";
import { skillInstructions } from "@/lib/skills/catalog";
import {
  claimTimer,
  finishTimer,
  getTimerById,
  recordRecurringRun,
} from "@/lib/timers/service";
import { type CallbackOutcome, runCallbackTimer } from "@/lib/voice/callback";

// Running a check means the model may call several tools, so this route
// needs more time than a normal chat request.
export const maxDuration = 120;

const bodySchema = z.object({ timerId: z.uuid() });

const CHECK_INSTRUCTIONS = `You are Yed, a business teammate. A timer you set earlier has just fired, so you are checking back on work you started.

Look at the current state with your tools (for example, the sandbox), then reply to the user with a short status update: what finished, what failed, and what should happen next. Only report what you actually observed. If you cannot check something, say so.`;

async function runCheck(timer: AgentTimer): Promise<string> {
  if (!(await entitledPlanFor(timer.userId))) {
    throw new Error("Choose a plan to use the agent.");
  }
  // Timer tools are left out so a check cannot schedule more checks.
  const tools = withToolFinder({
    ...skillTools,
    ...createBusinessTools(timer.userId),
    ...createMemoryFileTools(timer.userId),
    ...externalAgentTools(timer.userId),
  });
  const { text } = await generateText({
    instructions: `${CHECK_INSTRUCTIONS}\n\n${skillInstructions()}\n\n${toolPoolPrompt(toolHintsPrompt(tools))}`,
    model: getLanguageModel(DEFAULT_CHAT_MODEL),
    prepareStep: poolPrepareStep(tools),
    prompt: `Check on this: ${timer.payload}`,
    repairToolCall: repairInvalidToolInput,
    stopWhen: stepCountIs(8),
    tools,
  });
  return text.trim() || "The check finished without a written summary.";
}

// Returns where the message reached. A reminder or check is only "delivered" when it
// reached the owner's preferred update channel or the chat it was set in.
async function postToChat(
  timer: AgentTimer,
  text: string
): Promise<{ channel: boolean; chat: boolean }> {
  // The check-in also reaches the owner's linked Slack, Telegram, iMessage or
  // WhatsApp, so it is not only in the web chat.
  const channel = await postToOwnerChannel({
    scope: "timers",
    text: `${timer.label}\n\n${text}`.slice(0, 3000),
    userId: timer.userId,
  });
  if (!timer.chatId) {
    return { channel, chat: false };
  }
  await saveMessages({
    messages: [
      {
        attachments: [],
        chatId: timer.chatId,
        createdAt: new Date(),
        id: crypto.randomUUID(),
        parts: [{ text: `**${timer.label}**\n\n${text}`, type: "text" }],
        role: "assistant",
      },
    ],
  });
  return { channel, chat: true };
}

const CALLBACK_RESULT: Record<Exclude<CallbackOutcome, "invalid">, string> = {
  placed: "Call placed.",
  stopped: "Not placed: the owner has been told why.",
  waiting: "Waiting for the line to open. Checking again soon.",
};

const NOT_DELIVERED =
  "Not delivered: no update channel is set for this account, and this timer was not set in a chat. Choose an update channel on the Channels page.";

async function handler(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    // A 200 stops QStash retrying a request that can never succeed.
    return Response.json({ skipped: "invalid body" });
  }

  const timer = await getTimerById(parsed.data.timerId);
  if (!timer) {
    return Response.json({ skipped: "unknown timer" });
  }

  if (timer.kind === "arm") {
    // An arm timer sets the next step of a long-range calendar reminder. It posts
    // nothing. It is not claimed first, so a failure can be retried: a 500 makes
    // QStash deliver it again. Nothing has been set yet, so a retry is safe.
    if (timer.status === "done" || timer.status === "cancelled") {
      return Response.json({ skipped: "already handled" });
    }
    try {
      const outcome = await armCalendarReminder({
        armTimerId: timer.id,
        eventId: timer.payload,
        userId: timer.userId,
      });
      await finishTimer(timer.id, {
        result:
          outcome === "armed"
            ? "Reminder set for the next step."
            : "Skipped: the event changed or was cancelled.",
        status: "done",
      });
      return Response.json({ outcome });
    } catch (error) {
      console.error("[agent-callback] arm failed; QStash will retry", {
        error,
        timerId: timer.id,
      });
      return Response.json({ error: "arm failed" }, { status: 500 });
    }
  }

  if (timer.kind === "call") {
    // A call the agent scheduled for itself runs once. It is claimed first, so a duplicate
    // delivery cannot place the call twice. Policy is checked again when it runs.
    const claimed = await claimTimer(timer.id);
    if (!claimed) {
      return Response.json({ skipped: "already handled" });
    }
    try {
      const outcome = await runCallbackTimer(timer);
      if (outcome === "invalid") {
        await finishTimer(timer.id, {
          error: "The call details were not readable.",
          status: "failed",
        });
      } else {
        await finishTimer(timer.id, {
          result: CALLBACK_RESULT[outcome],
          status: "done",
        });
      }
      return Response.json({ outcome });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The call failed.";
      console.error("[agent-callback] scheduled call failed", {
        error,
        timerId: timer.id,
      });
      await finishTimer(timer.id, { error: message, status: "failed" });
      return Response.json({ failed: true });
    }
  }

  const isRecurring = Boolean(timer.cron);
  if (!isRecurring) {
    // One-time timers run once: a duplicate delivery finds the row already
    // claimed and does nothing.
    const claimed = await claimTimer(timer.id);
    if (!claimed) {
      return Response.json({ skipped: "already handled" });
    }
  } else if (timer.status === "cancelled") {
    return Response.json({ skipped: "cancelled" });
  }

  try {
    const result =
      timer.kind === "reminder" ? timer.payload : await runCheck(timer);
    const reached = await postToChat(timer, result);
    if (!(reached.channel || reached.chat)) {
      // Nothing reached the owner, so the timer is not marked as done. Its status
      // shows the owner that it needs an update channel.
      if (isRecurring) {
        await recordRecurringRun(timer.id, { error: NOT_DELIVERED });
      } else {
        await finishTimer(timer.id, { error: NOT_DELIVERED, status: "failed" });
      }
      return Response.json({ delivered: false });
    }
    if (isRecurring) {
      await recordRecurringRun(timer.id, { result });
    } else {
      await finishTimer(timer.id, { result, status: "done" });
    }
    return Response.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The check failed unexpectedly.";
    console.error("[agent-callback] timer failed", {
      error,
      timerId: timer.id,
    });
    if (isRecurring) {
      await recordRecurringRun(timer.id, { error: message });
    } else {
      await finishTimer(timer.id, { error: message, status: "failed" });
    }
    // Return 200 so QStash does not re-run a check that may already have
    // changed things in the sandbox. The failure is recorded on the timer.
    return Response.json({ failed: true });
  }
}

export const POST = verifySignatureAppRouter(handler);
