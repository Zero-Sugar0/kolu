import "server-only";

import type { VoiceCall } from "@/lib/db/schema";
import { finalizeInteraction } from "@/lib/followups/finalize";
import {
  callHasConversation,
  conversationCount,
  shouldSuppressCallEndNotice,
} from "@/lib/followups/rules";
import { isTerminal, mapTwilioStatus } from "@/lib/voice/call-status";
import { scheduleCallbackCall } from "@/lib/voice/callback";
import {
  E164_PATTERN,
  MAX_NO_ANSWER_TRIES,
  MISSED_CALL_DELAY_MINUTES,
  NO_ANSWER_WAIT_MINUTES,
} from "@/lib/voice/callback-rules";
import { recordCallMinutes } from "@/lib/voice/charge";
import { decryptSecret } from "@/lib/voice/crypto";
import { connectedSeconds, voiceMinutes } from "@/lib/voice/minutes";
import { notifyOwner } from "@/lib/voice/notify";
import { dispatchWaitingQuietly } from "@/lib/voice/queue";
import { isMissedInbound } from "@/lib/voice/queue-rules";
import {
  applyCallStatus,
  claimCallDuration,
  findCallByTwilioSid,
  getCallById,
  getVoiceAccountBySid,
} from "@/lib/voice/store";
import { cleanupTestRows, TEST_CALL_PURPOSE } from "@/lib/voice/test-call";
import { isValidTwilioSignature } from "@/lib/voice/twilio-signature";

const UNANSWERED = ["no_answer", "busy", "failed"];

// A call the agent placed that was not answered is tried again, up to the limit. A missed
// inbound call gets a call back a few minutes later. Both use the same policy checks as any
// other call when they are due, so a caller on the do-not-call list is never called.
async function followUpUnanswered(
  call: VoiceCall,
  status: string
): Promise<void> {
  if (!UNANSWERED.includes(status) || !(call.agentId && call.phoneNumberId)) {
    return;
  }
  if (call.direction === "outbound" && call.toNumber) {
    const tries = call.brief?.callbackTries;
    if (tries === undefined) {
      return;
    }
    if (tries + 1 < MAX_NO_ANSWER_TRIES) {
      await scheduleCallbackCall({
        agentId: call.agentId,
        callbackTries: tries + 1,
        delayMinutes: NO_ANSWER_WAIT_MINUTES,
        idempotencyKey: `retry:${call.id}`,
        label: `Retry call: ${call.purpose ?? "follow-up"}`.slice(0, 200),
        numberId: call.phoneNumberId,
        purpose: call.brief?.purpose ?? call.purpose ?? "Follow-up call",
        to: call.toNumber,
        userId: call.userId,
      });
      return;
    }
    await notifyOwner(
      call.userId,
      `Stopped calling ${call.toNumber} after ${MAX_NO_ANSWER_TRIES} unanswered tries${call.purpose ? ` (${call.purpose})` : ""}. Open Calls to follow up.`
    );
    return;
  }
  if (
    call.direction === "inbound" &&
    call.fromNumber &&
    E164_PATTERN.test(call.fromNumber) &&
    call.purpose !== TEST_CALL_PURPOSE
  ) {
    await scheduleCallbackCall({
      agentId: call.agentId,
      callbackTries: 0,
      delayMinutes: MISSED_CALL_DELAY_MINUTES,
      idempotencyKey: `missed:${call.id}`,
      label: "Call back a missed caller",
      numberId: call.phoneNumberId,
      purpose: call.purpose
        ? `Return a missed call about ${call.purpose}`
        : "Return a missed call",
      to: call.fromNumber,
      userId: call.userId,
    });
  }
}

// Handles one Twilio status callback. The signature is checked with the auth
// token of the subaccount named in the request, so only Twilio can finish a call.
// A repeated or late callback changes nothing, because applyCallStatus only
// moves a call that is still queued or in progress.
export async function handleStatusCallback(input: {
  params: Record<string, string>;
  signature: string;
  url: string;
}): Promise<{ ok: boolean }> {
  const accountSid = input.params.AccountSid ?? "";
  const callSid = input.params.CallSid ?? "";
  const account = accountSid
    ? await getVoiceAccountBySid(accountSid)
    : undefined;
  if (!account) {
    return { ok: false };
  }
  const authToken = decryptSecret(account.twilioAuthTokenEnc);
  if (
    !isValidTwilioSignature(authToken, input.url, input.params, input.signature)
  ) {
    return { ok: false };
  }

  const mapped = mapTwilioStatus(input.params.CallStatus ?? "");
  if (!mapped) {
    return { ok: true };
  }
  const call = await findCallByTwilioSid(callSid);
  if (!call || call.userId !== account.userId) {
    return { ok: true };
  }
  const seconds = connectedSeconds({
    claimedAt: call.claimedAt,
    startedAt: call.startedAt,
    twilioSeconds: input.params.CallDuration,
  });
  const claimed = seconds > 0 && (await claimCallDuration(call.id, seconds));
  if (claimed) {
    await recordCallMinutes(call.userId, voiceMinutes(seconds));
  }
  const changed = await applyCallStatus(call.id, mapped);
  if (call.purpose === TEST_CALL_PURPOSE) {
    await cleanupTestRows(call.userId);
  }
  const latest = (await getCallById(call.id)) ?? call;
  const latestSeconds =
    seconds || latest.durationSeconds || call.durationSeconds || 0;
  const latestStatus = latest.status;
  if (
    callHasConversation({
      durationSeconds: latestSeconds,
      messageCount: conversationCount(latest.messages),
      status: latestStatus,
      transcript: latest.transcript,
    })
  ) {
    await finalizeInteraction(call.userId, { id: call.id, kind: "call" });
  }
  // A caller who reached the business but got no answer, or hit a busy or failed line,
  // is worth knowing about. Nothing else would tell the owner.
  if (
    changed &&
    isMissedInbound({
      claimed: Boolean(call.claimedAt),
      direction: call.direction,
      status: mapped.status,
    })
  ) {
    await notifyOwner(
      call.userId,
      `Missed call from ${call.fromNumber ?? "an unknown number"}${call.purpose ? ` about ${call.purpose}` : ""} (${mapped.endedReason}). Open Calls to call back or follow up.`
    );
  }
  if (
    changed &&
    call.direction === "outbound" &&
    !shouldSuppressCallEndNotice({
      durationSeconds: latestSeconds,
      messageCount: conversationCount(latest.messages),
      status: latestStatus,
      transcript: latest.transcript,
    })
  ) {
    await notifyOwner(
      call.userId,
      `Outbound call${call.purpose ? ` (${call.purpose})` : ""} ended: ${mapped.endedReason}.`
    );
  }
  if (changed) {
    await followUpUnanswered(call, mapped.status);
  }
  // A call that ended frees a slot, so the next waiting caller can be taken.
  if (changed && isTerminal(mapped.status)) {
    await dispatchWaitingQuietly();
  }
  return { ok: true };
}
