import { generateText, stepCountIs } from "ai";
import { z } from "zod";
import { resolveProactiveChatId } from "@/lib/agent-events/target";
import { loadAgentContext, ownerTimeZone } from "@/lib/ai/agent-context";
import { TIMER_MAX_STEPS } from "@/lib/ai/budgets";
import {
  capHandoffNote,
  inspectLoop,
  stallStopWhen,
} from "@/lib/ai/loop-guard";
import { unattendedModelId } from "@/lib/ai/models";
import { toolPoolPrompt } from "@/lib/ai/prompts";
import { getLanguageModel } from "@/lib/ai/providers";
import {
  poolPrepareStep,
  toolHintsPrompt,
  withToolFinder,
} from "@/lib/ai/tool-pool";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { externalAgentTools } from "@/lib/ai/tools/agent-toolkit";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { listMemoryFiles } from "@/lib/business/memory-files";
import { getUserTimeZone } from "@/lib/business/store";
import { armCalendarReminder } from "@/lib/calendar/service";
import { postToOwnerChannel } from "@/lib/channels/owner-notify";
import { saveMessages } from "@/lib/db/queries";
import type { AgentTimer } from "@/lib/db/schema";
import { withRoutedSkill } from "@/lib/decisions/skill-router";
import { createDocumentFileTools } from "@/lib/files/document-tools";
import { runFollowupTimer } from "@/lib/followups/chase";
import { gateBackgroundTools } from "@/lib/policy/gate";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";
import { alertOwnerFailure } from "@/lib/recovery/alerts";
import { recordBackgroundFailure } from "@/lib/recovery/failures";
import { skillInstructions } from "@/lib/skills/catalog";
import { timerRetryDecision } from "@/lib/timers/retry-rules";
import {
  claimArmTimer,
  claimRecurringTimer,
  claimTimer,
  claimTimerDelivery,
  finishTimer,
  getTimerById,
  recordRecurringRun,
  releaseTimerForRetry,
} from "@/lib/timers/service";
import { type CallbackOutcome, runCallbackTimer } from "@/lib/voice/callback";

export const maxDuration = 120;

const bodySchema = z.object({ timerId: z.uuid() });

const CHECK_INSTRUCTIONS = `You are Yed, a business teammate. A timer you set earlier has just fired, so you are checking back on work you started.

Look at the current state with your tools (for example, the sandbox), then reply to the user with a short status update: what finished, what failed, and what should happen next. Only report what you actually observed. If you cannot check something, say so. High-impact actions wait for the owner's approval.`;

async function runCheck(timer: AgentTimer): Promise<string> {
  if (!(await entitledPlanFor(timer.userId))) {
    throw new Error("Choose a plan to use the agent.");
  }
  const timeZone = ownerTimeZone(await getUserTimeZone(timer.userId));
  const raw = withToolFinder({
    ...skillTools,
    ...createBusinessTools(timer.userId, timeZone),
    ...createMemoryFileTools(timer.userId),
    ...createKnowledgeTools(timer.userId),
    ...externalAgentTools(timer.userId),
    ...createDocumentFileTools({ userId: timer.userId }),
    ...(await getAppsAgentTools(timer.userId)),
  });
  const tools = await gateBackgroundTools(raw, {
    chatId: timer.chatId,
    surface: "timer",
    userId: timer.userId,
    userRequest: timer.payload,
  });
  const memoryFiles = await listMemoryFiles(timer.userId);
  const fileList = memoryFiles
    .map((file) => `${file.name}: ${file.description}`)
    .join("\n");
  const result = await generateText({
    instructions: await withRoutedSkill(
      `${CHECK_INSTRUCTIONS}\n\n${await loadAgentContext(timer.userId)}\n\nMemory files:\n${fileList || "(none)"}\n\n${skillInstructions()}\n\n${toolPoolPrompt(toolHintsPrompt(tools))}`,
      timer.payload,
      { chatId: timer.chatId, userId: timer.userId }
    ),
    model: getLanguageModel(unattendedModelId()),
    prepareStep: poolPrepareStep(tools),
    prompt: `Check on this: ${timer.payload}`,
    repairToolCall: repairInvalidToolInput,
    stopWhen: [stepCountIs(TIMER_MAX_STEPS), stallStopWhen()],
    tools,
  });
  return (
    capHandoffNote({
      inspection: inspectLoop({
        maxSteps: TIMER_MAX_STEPS,
        steps: result.steps,
      }),
      surface: "timer",
      text: result.text,
    }).trim() || "The check finished without a written summary."
  );
}

async function postToChat(
  timer: AgentTimer,
  text: string
): Promise<{ channel: boolean; chat: boolean }> {
  const channel = await postToOwnerChannel({
    scope: "timers",
    text: `${timer.label}\n\n${text}`.slice(0, 3000),
    userId: timer.userId,
  });
  // Meeting and call timers have no web chatId. Prefer the linked channel,
  // then the owner's latest chat, so a reminder still reaches them.
  const chatId =
    timer.chatId ??
    (channel ? null : await resolveProactiveChatId(timer.userId));
  if (!chatId) {
    return { channel, chat: false };
  }
  await saveMessages({
    messages: [
      {
        attachments: [],
        chatId,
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

async function failTimer(
  timer: AgentTimer,
  message: string,
  isRecurring: boolean
) {
  const attempts = Math.max(timer.attempts, 1);
  const decision = timerRetryDecision(attempts);
  if (decision.retry) {
    await releaseTimerForRetry(timer.id, message);
    return Response.json({ error: "retry" }, { status: 500 });
  }
  if (isRecurring) {
    await recordRecurringRun(timer.id, { error: message });
  } else {
    await finishTimer(timer.id, { error: message, status: "failed" });
  }
  await recordBackgroundFailure({
    attempts,
    error: message,
    source: "timer",
    sourceId: timer.id,
    userId: timer.userId,
  });
  await alertOwnerFailure({
    critical: true,
    source: "timer",
    text: `Timer "${timer.label}" failed after ${attempts} attempts: ${message.slice(0, 240)}`,
    userId: timer.userId,
  });
  return Response.json({ deadLetter: true, failed: true });
}

async function handler(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ skipped: "invalid body" });
  }

  const timer = await getTimerById(parsed.data.timerId);
  if (!timer) {
    return Response.json({ skipped: "unknown timer" });
  }

  if (timer.kind === "arm") {
    if (timer.status === "done" || timer.status === "cancelled") {
      return Response.json({ skipped: "already handled" });
    }
    const claimed = await claimArmTimer(timer.id);
    if (!claimed) {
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
      await releaseTimerForRetry(timer.id, "arm failed");
      return Response.json({ error: "arm failed" }, { status: 500 });
    }
  }

  if (timer.kind === "followup") {
    const claimed = await claimTimer(timer.id);
    if (!claimed) {
      return Response.json({ skipped: "already handled" });
    }
    try {
      const result = await runFollowupTimer(claimed);
      await finishTimer(timer.id, { result, status: "done" });
      return Response.json({ ok: true, result });
    } catch (error) {
      console.error("[agent-callback] follow-up failed", {
        error,
        timerId: claimed.id,
      });
      return failTimer(claimed, "The follow-up check failed.", false);
    }
  }

  if (timer.kind === "call") {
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
      console.error("[agent-callback] scheduled call failed", {
        error,
        timerId: timer.id,
      });
      return failTimer(claimed, "The call failed.", false);
    }
  }

  const isRecurring = Boolean(timer.cron);
  if (isRecurring && timer.status === "cancelled") {
    return Response.json({ skipped: "cancelled" });
  }
  const claimed = isRecurring
    ? await claimRecurringTimer(timer.id)
    : await claimTimer(timer.id);
  if (!claimed) {
    return Response.json({ skipped: "already handled" });
  }

  try {
    const alreadyDelivered =
      claimed.firedAt &&
      claimed.deliveredFiredAt &&
      claimed.deliveredFiredAt.getTime() === claimed.firedAt.getTime();
    if (alreadyDelivered) {
      const result = claimed.result ?? "Already delivered.";
      if (isRecurring) {
        await recordRecurringRun(claimed.id, { result });
      } else {
        await finishTimer(claimed.id, { result, status: "done" });
      }
      return Response.json({ skipped: "already delivered" });
    }
    const result =
      claimed.kind === "reminder" ? claimed.payload : await runCheck(claimed);
    const reached = await postToChat(claimed, result);
    if (!(reached.channel || reached.chat)) {
      if (isRecurring) {
        await recordRecurringRun(claimed.id, { error: NOT_DELIVERED });
      } else {
        await finishTimer(claimed.id, {
          error: NOT_DELIVERED,
          status: "failed",
        });
      }
      return Response.json({ delivered: false });
    }
    if (claimed.firedAt) {
      await claimTimerDelivery(claimed.id, claimed.firedAt);
    }
    if (isRecurring) {
      await recordRecurringRun(claimed.id, { result });
    } else {
      await finishTimer(claimed.id, { result, status: "done" });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[agent-callback] timer failed", {
      error,
      timerId: claimed.id,
    });
    return failTimer(claimed, "The check failed unexpectedly.", isRecurring);
  }
}

export const POST = verifyQStashAppRouter(handler);
