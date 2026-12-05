import "server-only";

import { decryptSecret, encryptSecret } from "@/lib/voice/crypto";
// Actions the owner takes from the Calls page: set up the business's Twilio
// subaccount, buy and release numbers, and place outbound calls.
import { requireEnv } from "@/lib/voice/env";
import { markupFromEnv, priceWithMarkup } from "@/lib/voice/pricing";
import {
  deletePhoneNumber,
  getAgent,
  getPhoneNumber,
  getVoiceAccount,
  insertCall,
  insertPhoneNumber,
  insertVoiceAccount,
  markCallFailed,
  setCallTwilioSid,
} from "@/lib/voice/store";
import {
  baseNumberPriceCents,
  buyNumber,
  closeSubaccount,
  createSubaccount,
  placeCall,
  releaseNumber,
  type TwilioCredentials,
} from "@/lib/voice/twilio";

const E164 = /^\+[1-9]\d{6,14}$/;

export function bridgeBaseUrl(): string {
  return requireEnv("VOICE_BRIDGE_URL").replace(/\/$/, "");
}

export async function ensureVoiceAccount(
  userId: string
): Promise<TwilioCredentials> {
  const existing = await getVoiceAccount(userId);
  if (existing) {
    return {
      accountSid: existing.twilioAccountSid,
      authToken: decryptSecret(existing.twilioAuthTokenEnc),
    };
  }
  // Check the encryption key before anything is created at Twilio. A failure
  // after creation would leave a subaccount that nothing here refers to.
  encryptSecret("setup-check");
  const created = await createSubaccount(`Kolu ${userId.slice(0, 8)}`);
  const undo = () => closeSubaccount(created.accountSid).catch(() => undefined);
  try {
    await insertVoiceAccount({
      twilioAccountSid: created.accountSid,
      twilioAuthTokenEnc: encryptSecret(created.authToken),
      userId,
    });
  } catch (error) {
    await undo();
    throw error;
  }
  const saved = await getVoiceAccount(userId);
  if (!saved) {
    await undo();
    throw new Error("Voice account was not saved");
  }
  // Another request for this user may have saved first. Keep the saved one and
  // close the duplicate, so only one subaccount is ever in use per business.
  if (saved.twilioAccountSid !== created.accountSid) {
    await undo();
  }
  return {
    accountSid: saved.twilioAccountSid,
    authToken: decryptSecret(saved.twilioAuthTokenEnc),
  };
}

// The price the business pays: Twilio's monthly cost plus our markup.
export async function quotePhoneNumber(): Promise<{
  baseCents: number;
  priceCents: number;
}> {
  const baseCents = await baseNumberPriceCents();
  return {
    baseCents,
    priceCents: priceWithMarkup(
      baseCents,
      markupFromEnv(process.env.VOICE_NUMBER_MARKUP_CENTS)
    ),
  };
}

export async function buyPhoneNumber(
  userId: string,
  input: { e164: string; locality: string | null; region: string | null }
) {
  if (!E164.test(input.e164)) {
    throw new Error("Use a full phone number, starting with +");
  }
  const account = await ensureVoiceAccount(userId);
  const quote = await quotePhoneNumber();
  const bought = await buyNumber(
    account,
    input.e164,
    `${bridgeBaseUrl()}/twilio/voice`
  );
  try {
    return await insertPhoneNumber({
      e164: bought.e164,
      locality: input.locality,
      monthlyCostCents: quote.baseCents,
      priceCents: quote.priceCents,
      region: input.region,
      twilioSid: bought.sid,
      userId,
    });
  } catch (error) {
    // Do not keep a number we could not record: it would be billed with no owner.
    await releaseNumber(account, bought.sid).catch(() => undefined);
    throw error;
  }
}

export async function releasePhoneNumber(userId: string, numberId: string) {
  const row = await getPhoneNumber(userId, numberId);
  if (!row) {
    return false;
  }
  const account = await ensureVoiceAccount(userId);
  await releaseNumber(account, row.twilioSid);
  await deletePhoneNumber(userId, numberId);
  return true;
}

export async function startOutboundCall(
  userId: string,
  input: { agentId: string; numberId: string; to: string }
) {
  if (!E164.test(input.to)) {
    throw new Error("Use the full number to call, starting with +");
  }
  const agent = await getAgent(userId, input.agentId);
  const number = await getPhoneNumber(userId, input.numberId);
  if (!(agent && number)) {
    throw new Error("Agent or number not found");
  }
  const call = await insertCall({
    agentId: agent.id,
    direction: "outbound",
    fromNumber: number.e164,
    phoneNumberId: number.id,
    status: "queued",
    toNumber: input.to,
    twilioSid: null,
    userId,
  });
  try {
    const account = await ensureVoiceAccount(userId);
    const sid = await placeCall(account, {
      from: number.e164,
      to: input.to,
      url: `${bridgeBaseUrl()}/twilio/voice?callId=${call.id}`,
    });
    await setCallTwilioSid(call.id, sid);
  } catch (error) {
    await markCallFailed(call.id);
    throw error;
  }
  return call;
}
