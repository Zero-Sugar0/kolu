import "server-only";

// What the voice bridge asks of Kolu. Every call has already passed the
// signature check in the route. These functions only do the work.
import {
  getPreferredChannelForUser,
  postChannelUpdate,
} from "@/lib/channels/bot";
import { decryptSecret } from "@/lib/voice/crypto";
import type { CallConfig } from "@/lib/voice/prompt";
import { buildCallConfig } from "@/lib/voice/prompt";
import {
  appendMessage,
  appendTurns,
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
  if (input.name !== "take_message") {
    return { message: "There is no such function." };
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
