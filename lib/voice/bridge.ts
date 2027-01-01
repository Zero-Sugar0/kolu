import "server-only";
import { getUserTimeZone } from "@/lib/business/store";
import type { VoiceCall } from "@/lib/db/schema";
import { withRoutedSkill } from "@/lib/decisions/skill-router";
import { loadCallFollowupContext } from "@/lib/followups/contact-context";
import { finalizeInteraction } from "@/lib/followups/finalize";
import {
  conversationCount,
  shouldSuppressCallEndNotice,
} from "@/lib/followups/rules";
import { withBusiness } from "@/lib/voice/agent-config";
import { callFunctions, runCallTool } from "@/lib/voice/call-tools";
import { recordCallMinutes } from "@/lib/voice/charge";
import { decryptSecret } from "@/lib/voice/crypto";
import { voiceMinutes, voiceSeconds } from "@/lib/voice/minutes";
import { notifyOwner } from "@/lib/voice/notify";
import type { CallConfig } from "@/lib/voice/prompt";
import { buildCallConfig, TOOLS_GUIDE } from "@/lib/voice/prompt";
import { hasFreeSlot, queueingOn } from "@/lib/voice/queue";
import {
  STOP_CALLING_PENDING_NOTE,
  STOP_CALLING_RULE,
} from "@/lib/voice/stop-calling";
import {
  appendMessage,
  appendTurns,
  claimCallDuration,
  claimVoiceCall,
  findCallByTwilioSid,
  findNumberByE164,
  finishCall,
  getAgentById,
  getCallById,
  getVoiceAccount,
  insertCall,
  markCallEnded,
  markCallInProgress,
} from "@/lib/voice/store";

export type Resolved = {
  accountSid: string;
  authToken: string;
  callId: string;
  config: CallConfig;
  // True when the call must wait in the queue before the agent takes it.
  queued?: boolean;
};

const MAX_TURNS_PER_BATCH = 100;

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function accountFor(userId: string) {
  const account = await getVoiceAccount(userId);
  if (!account) {
    return null;
  }
  return {
    accountSid: account.twilioAccountSid,
    authToken: decryptSecret(account.twilioAuthTokenEnc),
  };
}

// Finds the agent and the call for a stream that is starting. Outbound calls
// come with their callId. Inbound calls are matched by the number that was
// dialled, and a row is created for them.
// Adds the owner's tools to the call configuration, and a short guide for using them.
async function withTools(
  config: CallConfig,
  call: VoiceCall
): Promise<CallConfig> {
  const provider = config.think.provider.type;
  const functions = await callFunctions(
    call,
    typeof provider === "string" ? provider : ""
  );
  const stopCallingNote = call.stopCallingConfirmPending
    ? `\n\n${STOP_CALLING_PENDING_NOTE}`
    : "";
  const prompt = `${
    functions.length
      ? `${config.think.prompt}\n\n${TOOLS_GUIDE}`
      : config.think.prompt
  }\n\n${STOP_CALLING_RULE}${stopCallingNote}`;
  return {
    ...config,
    functions,
    think: {
      ...config.think,
      prompt: await withRoutedSkill(prompt, prompt.slice(0, 1500), {
        userId: call.userId,
      }),
    },
  };
}

export async function resolveCall(input: {
  callId?: string;
  callSid?: string;
  from?: string;
  to?: string;
}): Promise<Resolved | null> {
  const now = new Date();

  if (input.callId) {
    const call = await getCallById(input.callId);
    if (!call || call.status === "completed" || call.status === "failed") {
      return null;
    }
    const agent = call.agentId ? await getAgentById(call.agentId) : undefined;
    const account = await accountFor(call.userId);
    if (!(agent && account)) {
      return null;
    }
    await markCallInProgress(call.id);
    return {
      ...account,
      callId: call.id,
      config: await withTools(
        buildCallConfig(
          await withBusiness(agent, call.userId),
          await withTimeZone(call.userId, callOptions(call, now))
        ),
        call
      ),
    };
  }

  if (!(input.to && input.callSid)) {
    return null;
  }
  const number = await findNumberByE164(input.to);
  // A paused number (its owner's plan lapsed) takes no calls.
  if (!number?.agentId || number.lapsedSince) {
    return null;
  }
  const agent = await getAgentById(number.agentId);
  const account = await accountFor(number.userId);
  if (!(agent && account)) {
    return null;
  }
  const existing = await findCallByTwilioSid(input.callSid);
  // With the queue on, a call that finds no free slot waits. It is not taken yet.
  const queued = queueingOn() && !(await hasFreeSlot());
  const call =
    existing ??
    (await insertCall({
      agentId: agent.id,
      direction: "inbound",
      fromNumber: input.from ?? "",
      phoneNumberId: number.id,
      status: queued ? "queued" : "in_progress",
      toNumber: input.to,
      twilioSid: input.callSid,
      userId: number.userId,
    }));
  return {
    ...account,
    callId: call.id,
    config: await withTools(
      buildCallConfig(
        await withBusiness(agent, number.userId),
        await withTimeZone(number.userId, {
          callerNumber: input.from ?? "",
          direction: "inbound",
          now,
        })
      ),
      call
    ),
    queued: queued && call.status === "queued",
  };
}

async function withTimeZone<T extends { now: Date }>(
  userId: string,
  call: T
): Promise<T & { timeZone: string }> {
  return {
    ...call,
    timeZone: (await getUserTimeZone(userId)) ?? "UTC",
  };
}

// What the agent is told about a call, by its direction.
function callOptions(call: VoiceCall, now: Date) {
  if (call.direction === "inbound") {
    return {
      callerNumber: call.fromNumber ?? "",
      direction: "inbound" as const,
      now,
    };
  }
  return {
    brief: call.brief,
    callerNumber: call.toNumber,
    direction: "outbound" as const,
    now,
  };
}

// How long after a call starts the bridge may still take it for its media stream. A call
// Twilio never connects is never taken, and an old call cannot be replayed.
export const CLAIM_WINDOW_MS = 20 * 60 * 1000;

// Hands the bridge a call's configuration when its media stream opens. The claim is
// single use and is checked in Postgres, so any bridge instance can take any call.
export async function claimCall(callId: string): Promise<Resolved | null> {
  const call = await claimVoiceCall(
    callId,
    new Date(Date.now() - CLAIM_WINDOW_MS)
  );
  if (!call) {
    return null;
  }
  const agent = call.agentId ? await getAgentById(call.agentId) : undefined;
  const account = await accountFor(call.userId);
  if (!(agent && account)) {
    return null;
  }
  return {
    ...account,
    callId: call.id,
    config: await withTools(
      buildCallConfig(await withBusiness(agent, call.userId), {
        ...(await withTimeZone(call.userId, callOptions(call, new Date()))),
        followupContext: await loadCallFollowupContext({
          phone: call.direction === "inbound" ? call.fromNumber : call.toNumber,
          userId: call.userId,
        }).catch(() => ""),
      }),
      call
    ),
  };
}

export async function runAgentTool(input: {
  arguments: string;
  callId: string;
  name: string;
}): Promise<{ message: string }> {
  const call = await getCallById(input.callId);
  if (!call) {
    return { message: "This call is no longer open." };
  }
  if (input.name !== "take_message") {
    return {
      message: await runCallTool(call, input.name, input.arguments),
    };
  }
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(input.arguments) as Record<string, unknown>;
  } catch {
    args = {};
  }
  const callerName = clip(args.caller_name, 120);
  const reason = clip(args.reason, 1000);
  const callbackNumber = clip(args.callback_number, 30) || null;
  if (!(callerName && reason)) {
    return {
      message: "Ask for the caller's name and the reason, then try again.",
    };
  }
  await appendMessage(call.id, {
    at: new Date().toISOString(),
    callbackNumber,
    callerName,
    reason,
  });
  await notifyOwner(
    call.userId,
    `**Message from ${callerName}**\n\n${reason}${callbackNumber ? `\n\nCall back: ${callbackNumber}` : ""}`
  );
  return { message: "Message saved. The owner will get it." };
}

export async function saveTurns(
  callId: string,
  turns: unknown
): Promise<{ ask: string | null; saved: number }> {
  if (!Array.isArray(turns)) {
    return { ask: null, saved: 0 };
  }
  const clean = turns.slice(0, MAX_TURNS_PER_BATCH).flatMap((turn) => {
    const record = (turn ?? {}) as Record<string, unknown>;
    const text = clip(record.text, 2000);
    if (!text) {
      return [];
    }
    return [
      {
        at:
          typeof record.at === "string" ? record.at : new Date().toISOString(),
        role:
          record.role === "user" ? ("user" as const) : ("assistant" as const),
        text,
      },
    ];
  });
  if (clean.length) {
    await appendTurns(callId, clean);
    const { handleStopCalling } = await import(
      "@/lib/voice/stop-calling-handle"
    );
    const result = await handleStopCalling({ callId, turns: clean });
    return { ask: result.ask, saved: clean.length };
  }
  return { ask: null, saved: clean.length };
}

export async function endCall(input: {
  callId: string;
  durationSeconds: unknown;
  endedReason: unknown;
}): Promise<void> {
  const call = await getCallById(input.callId);
  if (!call) {
    return;
  }
  const duration = voiceSeconds(input.durationSeconds);
  const endedReason = clip(input.endedReason, 60) || "ended";
  const wasOpen = call.status === "queued" || call.status === "in_progress";
  const claimed = duration > 0 && (await claimCallDuration(call.id, duration));
  if (wasOpen) {
    if (claimed || duration === 0) {
      await finishCall(call.id, { durationSeconds: duration, endedReason });
    } else {
      await markCallEnded(call.id, endedReason);
    }
    const minutes = voiceMinutes(duration);
    const latest = (await getCallById(call.id)) ?? call;
    if (
      !shouldSuppressCallEndNotice({
        durationSeconds: duration,
        messageCount: conversationCount(latest.messages),
        status: "completed",
        transcript: latest.transcript,
        voicemail: latest.voicemail,
      })
    ) {
      await notifyOwner(
        call.userId,
        minutes > 0
          ? `**Call ${call.direction === "inbound" ? "from" : "to"} ${call.direction === "inbound" ? call.fromNumber : call.toNumber}** ended after ${minutes} min.`
          : `**Call ${call.direction === "inbound" ? "from" : "to"} ${call.direction === "inbound" ? call.fromNumber : call.toNumber}** ended.`
      );
    }
  }
  await finalizeInteraction(call.userId, { id: call.id, kind: "call" });
  const billed = (await getCallById(call.id)) ?? call;
  const billedSeconds = billed.durationSeconds ?? duration;
  if (billedSeconds > 0) {
    await recordCallMinutes({
      callId: call.id,
      minutes: voiceMinutes(billedSeconds),
      userId: call.userId,
    });
  }
}
