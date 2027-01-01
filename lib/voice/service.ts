import { assertCanBuyNumber } from "@/lib/voice/number-billing";
import "server-only";

// Actions the owner takes from the Calls page: set up the business's Twilio
// subaccount, buy and release numbers, and place outbound calls.
import { getUserTimeZone } from "@/lib/business/store";
import type { VoiceBrief } from "@/lib/db/schema";
import { decryptSecret, encryptSecret } from "@/lib/voice/crypto";
import { appBaseUrl, requireEnv } from "@/lib/voice/env";
import {
  DEFAULT_NUMBER_COUNTRY,
  isNanpE164,
  type NumberCountry,
  numberKindFromE164,
} from "@/lib/voice/number-country";
import {
  CALLING_HOURS,
  checkOutboundCaps,
  isWithinCallingHours,
  OUTBOUND_LIMITS,
} from "@/lib/voice/outbound-policy";
import { markupFromEnv, priceWithMarkup } from "@/lib/voice/pricing";
import {
  countOutboundCalls,
  deletePhoneNumber,
  getAgent,
  getPhoneNumber,
  getVoiceAccount,
  insertCall,
  insertPhoneNumber,
  insertVoiceAccount,
  isDoNotCall,
  listPhoneNumbers,
  markCallFailed,
  setCallTwilioSid,
} from "@/lib/voice/store";
import {
  baseNumberPriceCents,
  buyNumber,
  closeSubaccount,
  createSubaccount,
  placeCall as placeTwilioCall,
  releaseNumber,
  type TwilioCredentials,
  updateNumberWebhooks,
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
  const created = await createSubaccount(`Yed ${userId.slice(0, 8)}`);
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
export async function quotePhoneNumber(
  country: NumberCountry = DEFAULT_NUMBER_COUNTRY,
  kind: "local" | "tollFree" = "local"
): Promise<{
  baseCents: number;
  country: NumberCountry;
  kind: "local" | "tollFree";
  priceCents: number;
}> {
  const baseCents = await baseNumberPriceCents(country, kind);
  return {
    baseCents,
    country,
    kind,
    priceCents: priceWithMarkup(
      baseCents,
      markupFromEnv(process.env.VOICE_NUMBER_MARKUP_CENTS)
    ),
  };
}

export async function buyPhoneNumber(
  userId: string,
  input: {
    country?: NumberCountry;
    e164: string;
    locality: string | null;
    region: string | null;
  }
) {
  await assertCanBuyNumber(userId);
  if (!E164.test(input.e164)) {
    throw new Error("Use a full phone number, starting with +");
  }
  const country = input.country ?? DEFAULT_NUMBER_COUNTRY;
  if (!isNanpE164(input.e164)) {
    throw new Error("US and Canadian numbers must be +1 followed by 10 digits");
  }
  const account = await ensureVoiceAccount(userId);
  const quote = await quotePhoneNumber(country, numberKindFromE164(input.e164));
  const bought = await buyNumber(account, input.e164, {
    statusCallback: `${appBaseUrl()}/api/voice/status`,
    voiceUrl: `${bridgeBaseUrl()}/twilio/voice`,
  });
  try {
    return await insertPhoneNumber({
      country,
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

// Gives every number the owner already holds the current webhooks, so an inbound call
// that goes unanswered is reported. Numbers bought before the status callback existed
// need this once. Returns how many numbers were updated.
export async function refreshNumberWebhooks(userId: string): Promise<number> {
  const numbers = await listPhoneNumbers(userId);
  if (numbers.length === 0) {
    return 0;
  }
  const account = await ensureVoiceAccount(userId);
  const webhooks = {
    statusCallback: `${appBaseUrl()}/api/voice/status`,
    voiceUrl: `${bridgeBaseUrl()}/twilio/voice`,
  };
  let updated = 0;
  for (const number of numbers) {
    // biome-ignore lint/performance/noAwaitInLoops: one Twilio request per number
    await updateNumberWebhooks(account, number.twilioSid, webhooks);
    updated += 1;
  }
  return updated;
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

export type PlaceCallResult =
  | { callId: string; ok: true }
  | { callId: string | null; ok: false; reason: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

// The one way an outbound call starts. The UI and the chat tool both call it, so
// the rules cannot be skipped. A refused call is kept as a failed call with its
// reason, so the owner can see what was refused and why.
export type OutboundBlock = {
  code: "caps" | "dnc" | "hours" | "setup";
  reason: string;
};

// Why an outbound call to this number cannot go out now, or null when it can. It writes
// nothing, so a callback can wait and check again without filling the call history.
export async function outboundBlock(
  userId: string,
  to: string,
  now = new Date()
): Promise<OutboundBlock | null> {
  const [hour, day, calleeToday, open, doNotCall] = await Promise.all([
    countOutboundCalls(userId, { since: new Date(now.getTime() - HOUR_MS) }),
    countOutboundCalls(userId, { since: new Date(now.getTime() - DAY_MS) }),
    countOutboundCalls(userId, {
      since: new Date(now.getTime() - DAY_MS),
      to,
    }),
    countOutboundCalls(userId, { openOnly: true }),
    isDoNotCall(userId, to),
  ]);
  const zone = await getUserTimeZone(userId);
  if (!zone) {
    return {
      code: "setup",
      reason:
        "Set your time zone on the Calls page first. Calls only go out in your local hours.",
    };
  }
  if (!isWithinCallingHours(now, zone)) {
    return {
      code: "hours",
      reason: `Calls only go out between ${CALLING_HOURS.fromHour}:00 and ${CALLING_HOURS.toHour}:00 in your time zone. Try again later.`,
    };
  }
  const caps = checkOutboundCaps({ calleeToday, day, doNotCall, hour, open });
  if (!caps.ok) {
    return { code: doNotCall ? "dnc" : "caps", reason: caps.reason };
  }
  return null;
}

export async function placeCall(
  userId: string,
  input: {
    agentId: string;
    brief: VoiceBrief;
    numberId: string;
    retryCount?: number;
    retryOfId?: string;
    to: string;
  }
): Promise<PlaceCallResult> {
  const agent = await getAgent(userId, input.agentId);
  const number = await getPhoneNumber(userId, input.numberId);
  if (!(agent && number)) {
    return {
      callId: null,
      ok: false,
      reason: "That agent or number was not found.",
    };
  }
  if (!E164.test(input.to)) {
    return refuse(userId, {
      agentId: agent.id,
      brief: input.brief,
      fromNumber: number.e164,
      numberId: number.id,
      reason:
        "That number is not in full international form. Ask for it again.",
      to: input.to,
    });
  }

  const blocked = await outboundBlock(userId, input.to);
  if (blocked) {
    return refuse(userId, {
      agentId: agent.id,
      brief: input.brief,
      fromNumber: number.e164,
      numberId: number.id,
      reason: blocked.reason,
      to: input.to,
    });
  }
  const { callOverageCapBlock } = await import("@/lib/billing/overage-gate");
  const capBlock = await callOverageCapBlock(userId);
  if (capBlock) {
    return refuse(userId, {
      agentId: agent.id,
      brief: input.brief,
      fromNumber: number.e164,
      numberId: number.id,
      reason: capBlock,
      to: input.to,
    });
  }

  const call = await insertCall({
    agentId: agent.id,
    brief: input.brief,
    direction: "outbound",
    fromNumber: number.e164,
    phoneNumberId: number.id,
    purpose: input.brief.purpose,
    retryCount: input.retryCount ?? input.brief.callbackTries ?? 0,
    retryOfId: input.retryOfId ?? null,
    status: "queued",
    toNumber: input.to,
    twilioSid: null,
    userId,
  });
  try {
    const account = await ensureVoiceAccount(userId);
    const sid = await placeTwilioCall(account, {
      amdCallback: `${appBaseUrl()}/api/voice/amd`,
      from: number.e164,
      statusCallback: `${appBaseUrl()}/api/voice/status`,
      to: input.to,
      url: `${bridgeBaseUrl()}/twilio/voice?callId=${call.id}`,
    });
    await setCallTwilioSid(call.id, sid);
  } catch (error) {
    console.error(
      "[voice] outbound call not placed",
      error instanceof Error ? error.name : "UnknownError"
    );
    await markCallFailed(call.id);
    return {
      callId: call.id,
      ok: false,
      reason: "The call could not be placed. Try again.",
    };
  }
  return { callId: call.id, ok: true };
}

// Records a refused call with its reason. The reason never contains the number.
async function refuse(
  userId: string,
  input: {
    agentId: string;
    brief: VoiceBrief;
    fromNumber: string;
    numberId: string;
    reason: string;
    to: string;
  }
): Promise<PlaceCallResult> {
  console.warn("[voice] outbound call refused", input.reason);
  const call = await insertCall({
    agentId: input.agentId,
    brief: input.brief,
    direction: "outbound",
    endedReason: input.reason,
    fromNumber: input.fromNumber,
    phoneNumberId: input.numberId,
    purpose: input.brief.purpose,
    status: "failed",
    toNumber: input.to,
    twilioSid: null,
    userId,
  });
  return { callId: call.id, ok: false, reason: input.reason };
}

// The limits the Calls page shows before the owner places a call.
export async function outboundLimits(userId: string) {
  const now = new Date();
  const [hour, day] = await Promise.all([
    countOutboundCalls(userId, { since: new Date(now.getTime() - HOUR_MS) }),
    countOutboundCalls(userId, { since: new Date(now.getTime() - DAY_MS) }),
  ]);
  const timeZone = await getUserTimeZone(userId);
  return {
    dayLimit: OUTBOUND_LIMITS.perDay,
    dayUsed: day,
    hourLimit: OUTBOUND_LIMITS.perHour,
    hourUsed: hour,
    window: {
      fromHour: CALLING_HOURS.fromHour,
      timeZone,
      toHour: CALLING_HOURS.toHour,
    },
  };
}
