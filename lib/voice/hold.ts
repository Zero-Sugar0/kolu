import "server-only";

import { decryptSecret } from "@/lib/voice/crypto";
import { getVoiceAccountBySid } from "@/lib/voice/store";
import { isValidTwilioSignature } from "@/lib/voice/twilio-signature";

const LINE =
  "All of our representatives are busy right now. You are next, and we will be with you shortly. Thank you for waiting.";

export function holdTwiml(musicUrl: string): string {
  if (/^https:\/\//.test(musicUrl)) {
    // The line plays once. Play with loop="0" never ends, so Twilio does not ask again.
    return `<?xml version="1.0" encoding="UTF-8"?><Response><Say>${LINE}</Say><Play loop="0">${musicUrl}</Play></Response>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say>${LINE}</Say><Pause length="20"/></Response>`;
}

export function holdMusicUrl(requestUrl: string): string {
  return (
    process.env.HOLD_MUSIC_URL || new URL("/hold-music.wav", requestUrl).href
  );
}

export type HoldAuthDeps = {
  getAuthToken?: (accountSid: string) => Promise<string | undefined>;
};

async function defaultAuthToken(
  accountSid: string
): Promise<string | undefined> {
  const account = await getVoiceAccountBySid(accountSid);
  if (!account) {
    return;
  }
  return decryptSecret(account.twilioAuthTokenEnc);
}

// Twilio fetches this while a caller waits in the queue. The signature is
// checked with the subaccount auth token, the same way status and AMD callbacks are.
export async function handleHoldCallback(
  input: {
    params: Record<string, string>;
    signature: string;
    url: string;
  },
  deps: HoldAuthDeps = {}
): Promise<{ ok: boolean; twiml?: string }> {
  const accountSid = input.params.AccountSid ?? "";
  if (!accountSid) {
    return { ok: false };
  }
  const authToken = await (deps.getAuthToken ?? defaultAuthToken)(accountSid);
  if (
    !authToken ||
    !isValidTwilioSignature(authToken, input.url, input.params, input.signature)
  ) {
    return { ok: false };
  }
  return { ok: true, twiml: holdTwiml(holdMusicUrl(input.url)) };
}
