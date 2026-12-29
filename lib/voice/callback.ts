import "server-only";

import type { AgentTimer, VoiceBrief } from "@/lib/db/schema";
import { scheduleTimer } from "@/lib/timers/service";
import {
  CALLBACK_WAIT_MINUTES,
  callbackBrief,
  MAX_CALLBACK_WAITS,
  nextStep,
  parseCallbackPayload,
  preserveCallbackBrief,
} from "@/lib/voice/callback-rules";
import { notifyOwner } from "@/lib/voice/notify";
import { outboundBlock, placeCall } from "@/lib/voice/service";

// A call the agent schedules for itself. The owner approved the call that led to it,
// so nothing waits for a second approval. The policy checks (do-not-call list, calling
// hours, caps) run again when the call is due, not only when it was scheduled.

export type CallbackRequest = {
  agentId: string;
  brief?: VoiceBrief;
  callbackTries?: number;
  delayMinutes: number;
  idempotencyKey?: string;
  label: string;
  numberId: string;
  purpose: string;
  retryCount?: number;
  retryOfId?: string;
  to: string;
  userId: string;
};

export async function scheduleCallbackCall(
  request: CallbackRequest,
  attempt = 0
): Promise<{ fireAt: Date; timerId: string }> {
  const brief = request.brief
    ? preserveCallbackBrief(request.brief, request.callbackTries ?? 0)
    : callbackBrief(request.purpose, request.callbackTries ?? 0);
  const payload = JSON.stringify({
    agentId: request.agentId,
    attempt,
    brief,
    numberId: request.numberId,
    retryCount: request.retryCount,
    retryOfId: request.retryOfId,
    to: request.to,
  });
  const { timer } = await scheduleTimer({
    delaySeconds: request.delayMinutes * 60,
    idempotencyKey: request.idempotencyKey,
    kind: "call",
    label: request.label,
    payload,
    userId: request.userId,
  });
  const fireAt =
    timer.fireAt ?? new Date(Date.now() + request.delayMinutes * 60_000);
  return { fireAt, timerId: timer.id };
}

// Tells the owner why a scheduled call did not go out, so the owner can act.
async function stopCallback(
  userId: string,
  to: string,
  purpose: string,
  reason: string
): Promise<"stopped"> {
  await notifyOwner(
    userId,
    `A scheduled call to ${to} (${purpose}) did not go out: ${reason}`
  );
  return "stopped";
}

export type CallbackOutcome = "invalid" | "placed" | "stopped" | "waiting";

// Runs one due call timer: place the call, wait for a blocked line, or stop and tell the owner.
export async function runCallbackTimer(
  timer: AgentTimer
): Promise<CallbackOutcome> {
  const payload = parseCallbackPayload(timer.payload);
  if (!payload) {
    return "invalid";
  }
  const { agentId, attempt, brief, numberId, retryCount, retryOfId, to } =
    payload;
  const { purpose } = brief;

  const block = await outboundBlock(timer.userId, to);
  const step = nextStep(block);

  if (step === "stop" && block) {
    return await stopCallback(timer.userId, to, purpose, block.reason);
  }

  if (step === "wait" && block) {
    if (block.code !== "caps" && block.code !== "hours") {
      return "stopped";
    }
    if (attempt >= MAX_CALLBACK_WAITS) {
      return await stopCallback(
        timer.userId,
        to,
        purpose,
        "the line stayed blocked for too long"
      );
    }
    await scheduleCallbackCall(
      {
        agentId,
        brief: brief as VoiceBrief,
        callbackTries: brief.callbackTries,
        delayMinutes: CALLBACK_WAIT_MINUTES[block.code],
        label: timer.label,
        numberId,
        purpose,
        retryCount,
        retryOfId,
        to,
        userId: timer.userId,
      },
      attempt + 1
    );
    return "waiting";
  }

  const result = await placeCall(timer.userId, {
    agentId,
    brief: brief as VoiceBrief,
    numberId,
    retryCount,
    retryOfId,
    to,
  });
  if (!result.ok) {
    return await stopCallback(timer.userId, to, purpose, result.reason);
  }
  return "placed";
}
