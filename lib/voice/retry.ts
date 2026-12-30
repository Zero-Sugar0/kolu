import "server-only";

import { eq } from "drizzle-orm";
import { createTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { type VoiceBrief, type VoiceCall, voiceCall } from "@/lib/db/schema";
import { loadFollowupPhase3Settings } from "@/lib/followups/settings";
import { scheduleCallbackCall } from "@/lib/voice/callback";
import {
  MAX_NO_ANSWER_TRIES,
  NO_ANSWER_WAIT_MINUTES,
} from "@/lib/voice/callback-rules";
import { outboundBlock } from "@/lib/voice/service";

const UNANSWERED = ["no_answer", "busy", "failed"];

function fullBrief(call: VoiceCall, tries: number): VoiceBrief {
  const { brief } = call;
  return {
    appSlugs: brief?.appSlugs,
    callbackTries: tries,
    endWhen: brief?.endWhen ?? "",
    mustCollect: brief?.mustCollect ?? [],
    mustNotSay: brief?.mustNotSay ?? [],
    mustSay: brief?.mustSay ?? [],
    purpose: brief?.purpose ?? call.purpose ?? "Follow-up call",
  };
}

export async function retryUnansweredOutbound(
  call: VoiceCall,
  status: string
): Promise<void> {
  if (!UNANSWERED.includes(status) || !(call.agentId && call.phoneNumberId)) {
    return;
  }
  if (call.direction !== "outbound" || !call.toNumber) {
    return;
  }
  const settings = await loadFollowupPhase3Settings(call.userId);
  const agentScheduled = call.brief?.callbackTries !== undefined;
  if (!(settings.followupCallRetriesEnabled || agentScheduled)) {
    return;
  }
  const tries = call.retryCount || call.brief?.callbackTries || 0;
  if (tries + 1 >= MAX_NO_ANSWER_TRIES) {
    const brief = fullBrief(call, tries);
    await createTask({
      description: [
        `Retries for ${call.toNumber} are exhausted.`,
        `Purpose: ${brief.purpose}`,
        brief.mustSay.length ? `Must say: ${brief.mustSay.join("; ")}` : null,
        brief.mustCollect.length
          ? `Must collect: ${brief.mustCollect.join("; ")}`
          : null,
        `History: ${tries + 1} unanswered tries.`,
      ]
        .filter(Boolean)
        .join("\n"),
      idempotencyKey: `retry-exhausted:${call.id}`,
      title: `Call back ${call.toNumber}`.slice(0, 200),
      userId: call.userId,
    });
    return;
  }
  const block = await outboundBlock(call.userId, call.toNumber);
  const delayMinutes =
    block?.code === "caps" ? 24 * 60 : NO_ANSWER_WAIT_MINUTES;
  await scheduleCallbackCall({
    agentId: call.agentId,
    brief: fullBrief(call, tries + 1),
    callbackTries: tries + 1,
    delayMinutes,
    idempotencyKey: `retry:${call.id}`,
    label: `Retry call: ${call.purpose ?? "follow-up"}`.slice(0, 200),
    numberId: call.phoneNumberId,
    purpose: call.brief?.purpose ?? call.purpose ?? "Follow-up call",
    retryCount: tries + 1,
    retryOfId: call.retryOfId ?? call.id,
    to: call.toNumber,
    userId: call.userId,
  });
  await db
    .update(voiceCall)
    .set({ retryCount: tries + 1 })
    .where(eq(voiceCall.id, call.id));
}
