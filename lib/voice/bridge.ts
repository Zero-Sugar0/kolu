import "server-only";

// What the voice bridge asks of Kolu. Every call has already passed the
// signature check in the route. These functions only do the work.
import {
  getPreferredChannelForUser,
  postChannelUpdate,
} from "@/lib/channels/bot";
import type { VoiceCall } from "@/lib/db/schema";
import { decryptSecret } from "@/lib/voice/crypto";
import {
  checkOutboundDestination,
  OUTBOUND_LIMITS,
} from "@/lib/voice/outbound-policy";
import type { CallConfig } from "@/lib/voice/prompt";
import { buildCallConfig } from "@/lib/voice/prompt";
import { startOutboundCall } from "@/lib/voice/service";
import {
  appendMessage,
  appendTurns,
  countRecentOutboundCalls,
  findCallByTwilioSid,
  findNumberByE164,
  finishCall,
  getAgentById,
  getCallById,
  getVoiceAccount,
  insertCall,
  markCallInProgress,
} from "@/lib/voice/store";

export type Resolved = {
  accountSid: string;
  authToken: string;
  callId: string;
  config: CallConfig;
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
      config: buildCallConfig(agent, { callerNumber: call.toNumber, now }),
    };
  }

  if (!(input.to && input.callSid)) {
    return null;
  }
  const number = await findNumberByE164(input.to);
  if (!number?.agentId) {
    return null;
  }
  const agent = await getAgentById(number.agentId);
  const account = await accountFor(number.userId);
  if (!(agent && account)) {
    return null;
  }
  const existing = await findCallByTwilioSid(input.callSid);
  const call =
    existing ??
    (await insertCall({
      agentId: agent.id,
      direction: "inbound",
      fromNumber: input.from ?? "",
      phoneNumberId: number.id,
      status: "in_progress",
      toNumber: input.to,
      twilioSid: input.callSid,
      userId: number.userId,
    }));
  return {
    ...account,
    callId: call.id,
    config: buildCallConfig(agent, { callerNumber: input.from ?? "", now }),
  };
}

async function notifyOwner(userId: string, text: string) {
  const channel = await getPreferredChannelForUser(userId);
  if (!channel) {
    return;
  }
  try {
    await postChannelUpdate({ text, threadId: channel.threadId });
  } catch (error) {
    console.error(
      "[voice] owner notification failed",
      error instanceof Error ? error.name : "UnknownError"
    );
  }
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
  if (input.name === "place_outbound_call") {
    return placeOutboundCall(call, parseToolArgs(input.arguments));
  }
  if (input.name !== "take_message") {
    return { message: "There is no such function." };
  }
  const args = parseToolArgs(input.arguments);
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

function parseToolArgs(text: string): Record<string, unknown> {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// The agent places a call on the business's behalf. The destination must pass
// the policy in outbound-policy.ts, and the business has an hourly cap. The
// call is recorded like any other outbound call.
async function placeOutboundCall(
  call: VoiceCall,
  args: Record<string, unknown>
): Promise<{ message: string }> {
  if (!call.agentId) {
    return { message: "This line has no agent, so no call can be placed." };
  }
  const [agent, number] = await Promise.all([
    getAgentById(call.agentId),
    findNumberByE164(call.toNumber),
  ]);
  if (!(agent && number)) {
    return { message: "This line is not set up for calls. Take a message." };
  }
  const to = clip(args.to, 30);
  const decision = checkOutboundDestination({
    callerNumber: call.fromNumber,
    direction: call.direction,
    to,
    transferNumber: agent.transferNumber,
  });
  if (!decision.ok) {
    return { message: decision.reason };
  }
  const recent = await countRecentOutboundCalls(
    call.userId,
    new Date(Date.now() - 60 * 60 * 1000)
  );
  if (recent >= OUTBOUND_LIMITS.perHour) {
    return {
      message:
        "The hourly limit for calls has been reached. Offer to have the team call back.",
    };
  }
  try {
    await startOutboundCall(call.userId, {
      agentId: agent.id,
      numberId: number.id,
      to,
    });
  } catch {
    return {
      message: "The call could not be placed. Offer to take a message.",
    };
  }
  return {
    message:
      "Calling now. Tell the caller you are calling them, and keep it brief.",
  };
}

export async function saveTurns(
  callId: string,
  turns: unknown
): Promise<number> {
  if (!Array.isArray(turns)) {
    return 0;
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
  }
  return clean.length;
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
  const duration = Number(input.durationSeconds);
  await finishCall(call.id, {
    durationSeconds:
      Number.isFinite(duration) && duration >= 0 ? Math.round(duration) : 0,
    endedReason: clip(input.endedReason, 60) || "ended",
  });
  const minutes = Math.max(
    1,
    Math.round((Number.isFinite(duration) ? duration : 0) / 60)
  );
  await notifyOwner(
    call.userId,
    `**Call ${call.direction === "inbound" ? "from" : "to"} ${call.direction === "inbound" ? call.fromNumber : call.toNumber}** ended after about ${minutes} min.`
  );
}
