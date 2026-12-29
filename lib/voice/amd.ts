import "server-only";

import { eq } from "drizzle-orm";
import { createTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { voiceCall } from "@/lib/db/schema";
import { loadFollowupPhase3Settings } from "@/lib/followups/settings";
import { isMachineAnswer, voicemailScript } from "@/lib/voice/amd-rules";
import { decryptSecret } from "@/lib/voice/crypto";
import { appBaseUrl } from "@/lib/voice/env";
import { findCallByTwilioSid, getVoiceAccountBySid } from "@/lib/voice/store";
import { updateLiveCall } from "@/lib/voice/twilio";
import { isValidTwilioSignature } from "@/lib/voice/twilio-signature";

export async function handleAmdCallback(input: {
  params: Record<string, string>;
  signature: string;
  url: string;
}): Promise<{ ok: boolean }> {
  const accountSid = input.params.AccountSid ?? "";
  const callSid = input.params.CallSid ?? "";
  const answeredBy = input.params.AnsweredBy ?? "";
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
  const call = await findCallByTwilioSid(callSid);
  if (!call || call.userId !== account.userId) {
    return { ok: true };
  }
  await db
    .update(voiceCall)
    .set({ answeredBy: answeredBy.slice(0, 32) })
    .where(eq(voiceCall.id, call.id));
  if (!isMachineAnswer(answeredBy)) {
    return { ok: true };
  }
  await db
    .update(voiceCall)
    .set({ voicemail: true })
    .where(eq(voiceCall.id, call.id));
  const settings = await loadFollowupPhase3Settings(call.userId);
  const credentials = {
    accountSid: account.twilioAccountSid,
    authToken,
  };
  if (settings.followupVoicemailBehavior === "leave_message") {
    const script = voicemailScript(call.brief?.purpose ?? call.purpose);
    try {
      await updateLiveCall(credentials, callSid, {
        twiml: `<Response><Say>${escapeXml(script)}</Say><Hangup/></Response>`,
      });
    } catch {
      // The call may already be closed. The AMD result is still stored.
    }
    return { ok: true };
  }
  try {
    await updateLiveCall(credentials, callSid, { status: "completed" });
  } catch {
    // Hang up can fail if Twilio already closed the call. Still draft the task.
  }
  const draft = `We called ${call.toNumber} and reached voicemail about ${call.purpose ?? "the agreed follow-up"}. Please send a short written follow-up.`;
  await createTask({
    description: draft,
    idempotencyKey: `voicemail:${call.id}`,
    title: `Follow up in writing after voicemail to ${call.toNumber}`.slice(
      0,
      200
    ),
    userId: call.userId,
  });
  return { ok: true };
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function amdCallbackUrl(): string {
  return `${appBaseUrl()}/api/voice/amd`;
}
