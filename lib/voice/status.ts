import "server-only";

import { callNeedsFollowup } from "@/lib/followups/rules";
import { queueFollowupQuietly } from "@/lib/followups/service";
import { mapTwilioStatus } from "@/lib/voice/call-status";
import { recordCallMinutes } from "@/lib/voice/charge";
import { decryptSecret } from "@/lib/voice/crypto";
import { voiceMinutes, voiceSeconds } from "@/lib/voice/minutes";
import { notifyOwner } from "@/lib/voice/notify";
import {
  applyCallStatus,
  claimCallDuration,
  findCallByTwilioSid,
  getVoiceAccountBySid,
} from "@/lib/voice/store";
import { cleanupTestRows, TEST_CALL_PURPOSE } from "@/lib/voice/test-call";
import { isValidTwilioSignature } from "@/lib/voice/twilio-signature";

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
  const seconds = voiceSeconds(input.params.CallDuration);
  const claimed = seconds > 0 && (await claimCallDuration(call.id, seconds));
  if (claimed) {
    await recordCallMinutes(call.userId, voiceMinutes(seconds));
  }
  const changed = await applyCallStatus(call.id, mapped);
  if (call.purpose === TEST_CALL_PURPOSE) {
    await cleanupTestRows(call.userId);
  }
  if (
    changed &&
    callNeedsFollowup({ durationSeconds: seconds, status: mapped.status })
  ) {
    await queueFollowupQuietly(call.userId, { id: call.id, kind: "call" });
  }
  // A caller who reached the business but got no answer, or hit a busy or failed line,
  // is worth knowing about. Nothing else would tell the owner.
  if (
    changed &&
    call.direction === "inbound" &&
    ["no_answer", "busy", "failed"].includes(mapped.status)
  ) {
    await notifyOwner(
      call.userId,
      `Missed call from ${call.fromNumber ?? "an unknown number"}${call.purpose ? ` about ${call.purpose}` : ""} (${mapped.endedReason}). Open Calls to call back or follow up.`
    );
  }
  if (changed && call.direction === "outbound") {
    await notifyOwner(
      call.userId,
      `Outbound call${call.purpose ? ` (${call.purpose})` : ""} ended: ${mapped.endedReason}.`
    );
  }
  return { ok: true };
}
