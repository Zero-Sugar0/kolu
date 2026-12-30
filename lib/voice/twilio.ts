import "server-only";

// Twilio's REST API, called with fetch. The master account creates one
// subaccount per business. Each business's numbers and calls use that
// subaccount's own credentials.
import {
  DEFAULT_NUMBER_COUNTRY,
  type NumberCountry,
  type NumberKind,
  parseNumberCountry,
} from "@/lib/voice/number-country";
import {
  availableNumbersUrl,
  type NumberSearchQuery,
  numberPricingUrl,
  priceCentsFromTwilio,
} from "@/lib/voice/number-search";
import { fallbackBaseCents } from "@/lib/voice/pricing";

const API = "https://api.twilio.com/2010-04-01";

export type TwilioCredentials = { accountSid: string; authToken: string };
// Logs enough to tell a Twilio rejection from a configuration or database fault,
// without the auth token or any caller data.
export function describeVoiceError(error: unknown): string {
  if (error instanceof TwilioError) {
    return `TwilioError status=${error.status} code=${error.code ?? "none"} message=${error.message}`;
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message.slice(0, 200)}`;
  }
  return "UnknownError";
}

export class TwilioError extends Error {
  code: number | null;
  status: number;

  constructor(status: number, message: string, code: number | null = null) {
    super(message);
    this.name = "TwilioError";
    this.status = status;
    this.code = code;
  }
}

export function masterCredentials(): TwilioCredentials {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!(accountSid && authToken)) {
    throw new Error("TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be set");
  }
  return { accountSid, authToken };
}

async function twilioRequest<T>(
  credentials: TwilioCredentials,
  url: string,
  options: { form?: URLSearchParams; method?: "DELETE" | "GET" | "POST" } = {}
): Promise<T | null> {
  const auth = Buffer.from(
    `${credentials.accountSid}:${credentials.authToken}`
  ).toString("base64");
  const response = await fetch(url, {
    body: options.form,
    headers: { authorization: `Basic ${auth}` },
    method: options.method ?? "GET",
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 204) {
    return null;
  }
  if (!response.ok) {
    // Twilio's error body names the rejected parameter. It holds no credentials.
    const body = (await response.json().catch(() => null)) as {
      code?: number;
      message?: string;
    } | null;
    throw new TwilioError(
      response.status,
      body?.message?.slice(0, 200) ?? `Twilio responded ${response.status}`,
      typeof body?.code === "number" ? body.code : null
    );
  }
  return (await response.json()) as T;
}

export async function createSubaccount(
  friendlyName: string
): Promise<TwilioCredentials> {
  const created = await twilioRequest<{ auth_token: string; sid: string }>(
    masterCredentials(),
    `${API}/Accounts.json`,
    {
      form: new URLSearchParams({ FriendlyName: friendlyName.slice(0, 64) }),
      method: "POST",
    }
  );
  if (!created) {
    throw new Error("Twilio did not return a subaccount");
  }
  return { accountSid: created.sid, authToken: created.auth_token };
}

// Closes a subaccount. Used only to undo a subaccount that was created at Twilio
// but never recorded here, so it does not stay open and count toward the limit.
export async function closeSubaccount(accountSid: string): Promise<void> {
  await twilioRequest(
    masterCredentials(),
    `${API}/Accounts/${accountSid}.json`,
    {
      form: new URLSearchParams({ Status: "closed" }),
      method: "POST",
    }
  );
}

export type AvailableNumber = {
  country: NumberCountry;
  e164: string;
  kind: NumberKind;
  locality: string | null;
  region: string | null;
};

export async function searchAvailableNumbers(
  account: TwilioCredentials,
  query: NumberSearchQuery
): Promise<AvailableNumber[]> {
  const result = await twilioRequest<{
    available_phone_numbers: {
      iso_country?: string | null;
      locality: string | null;
      phone_number: string;
      region: string | null;
    }[];
  }>(account, availableNumbersUrl(account.accountSid, query));
  return (result?.available_phone_numbers ?? []).map((row) => {
    const reported = row.iso_country?.trim()
      ? parseNumberCountry(row.iso_country)
      : null;
    return {
      country: reported ?? query.country,
      e164: row.phone_number,
      kind: query.kind,
      locality: row.locality,
      region: row.region,
    };
  });
}

// The webhooks every voice number needs. The voice URL starts a call. The status
// callback reports how each inbound call ended, so a missed call can be told to the
// owner. Without it, Twilio never reports an unanswered inbound call.
export function numberWebhookForm(input: {
  statusCallback: string;
  voiceUrl: string;
}): URLSearchParams {
  return new URLSearchParams({
    StatusCallback: input.statusCallback,
    StatusCallbackMethod: "POST",
    VoiceMethod: "POST",
    VoiceUrl: input.voiceUrl,
  });
}

export async function buyNumber(
  account: TwilioCredentials,
  e164: string,
  webhooks: { statusCallback: string; voiceUrl: string }
): Promise<{ e164: string; sid: string }> {
  const bought = await twilioRequest<{ phone_number: string; sid: string }>(
    account,
    `${API}/Accounts/${account.accountSid}/IncomingPhoneNumbers.json`,
    {
      form: new URLSearchParams([
        ...numberWebhookForm(webhooks).entries(),
        ["PhoneNumber", e164],
      ]),
      method: "POST",
    }
  );
  if (!bought) {
    throw new Error("Twilio did not return the number");
  }
  return { e164: bought.phone_number, sid: bought.sid };
}

// Sets the same webhooks on a number that was bought before the status callback existed.
export async function updateNumberWebhooks(
  account: TwilioCredentials,
  numberSid: string,
  webhooks: { statusCallback: string; voiceUrl: string }
): Promise<void> {
  await twilioRequest(
    account,
    `${API}/Accounts/${account.accountSid}/IncomingPhoneNumbers/${numberSid}.json`,
    { form: numberWebhookForm(webhooks), method: "POST" }
  );
}

export async function releaseNumber(
  account: TwilioCredentials,
  numberSid: string
): Promise<void> {
  await twilioRequest(
    account,
    `${API}/Accounts/${account.accountSid}/IncomingPhoneNumbers/${numberSid}.json`,
    { method: "DELETE" }
  );
}

export async function placeCall(
  account: TwilioCredentials,
  call: {
    amdCallback?: string;
    from: string;
    statusCallback: string;
    to: string;
    url: string;
  }
): Promise<string> {
  const form = new URLSearchParams({
    From: call.from,
    Method: "POST",
    StatusCallback: call.statusCallback,
    StatusCallbackMethod: "POST",
    To: call.to,
    Url: call.url,
  });
  // Official AMD parameters: MachineDetection, AsyncAmd, AsyncAmdStatusCallback.
  // DetectMessageEnd waits for the greeting to finish so a scripted message can play.
  if (call.amdCallback) {
    form.set("MachineDetection", "DetectMessageEnd");
    form.set("AsyncAmd", "true");
    form.set("AsyncAmdStatusCallback", call.amdCallback);
    form.set("AsyncAmdStatusCallbackMethod", "POST");
  }
  const created = await twilioRequest<{ sid: string }>(
    account,
    `${API}/Accounts/${account.accountSid}/Calls.json`,
    {
      form,
      method: "POST",
    }
  );
  if (!created) {
    throw new Error("Twilio did not return the call");
  }
  return created.sid;
}

// Updates a live call. Status=completed hangs up. Twiml replaces the current
// instructions, for example to leave a short voicemail and hang up.
export async function updateLiveCall(
  account: TwilioCredentials,
  callSid: string,
  update: { status?: "completed"; twiml?: string }
): Promise<void> {
  const form = new URLSearchParams();
  if (update.status) {
    form.set("Status", update.status);
  }
  if (update.twiml) {
    form.set("Twiml", update.twiml);
  }
  await twilioRequest(
    account,
    `${API}/Accounts/${account.accountSid}/Calls/${callSid}.json`,
    { form, method: "POST" }
  );
}

// The monthly price Twilio charges for a number, in cents. Cached per country
// and type for an hour. If Twilio's price cannot be read, the fallback is used.
const cachedBase = new Map<string, { cents: number; expires: number }>();

export async function baseNumberPriceCents(
  country: NumberCountry = DEFAULT_NUMBER_COUNTRY,
  kind: NumberKind = "local"
): Promise<number> {
  const cacheKey = `${country}:${kind}`;
  const cached = cachedBase.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return cached.cents;
  }
  let cents = fallbackBaseCents(kind);
  try {
    const priced = await twilioRequest<{
      phone_number_prices: { base_price: string; number_type: string }[];
    }>(masterCredentials(), numberPricingUrl(country));
    const parsed = priceCentsFromTwilio(priced?.phone_number_prices, kind);
    if (parsed !== null) {
      cents = parsed;
    }
  } catch (error) {
    console.error(
      "[voice] number price lookup failed",
      error instanceof Error ? error.name : "UnknownError"
    );
  }
  cachedBase.set(cacheKey, { cents, expires: Date.now() + 60 * 60 * 1000 });
  return cents;
}

// Finds the SID of a queue by its name on this account. The first Enqueue creates it.
export async function findQueueSid(
  account: TwilioCredentials,
  name: string
): Promise<string | null> {
  const found = await twilioRequest<{ queues?: { sid: string }[] }>(
    account,
    `${API}/Accounts/${account.accountSid}/Queues.json?FriendlyName=${encodeURIComponent(name)}`
  );
  return found?.queues?.[0]?.sid ?? null;
}

// Moves the caller at the front of a queue out of it, to run the TwiML at `url`.
// Returns false when Twilio refuses, for example because the caller has already hung up.
export async function dequeueFront(
  account: TwilioCredentials,
  queueSid: string,
  url: string
): Promise<boolean> {
  const updated = await twilioRequest<{ call_sid?: string }>(
    account,
    `${API}/Accounts/${account.accountSid}/Queues/${queueSid}/Members/Front.json`,
    {
      form: new URLSearchParams({ Method: "POST", Url: url }),
      method: "POST",
    }
  );
  return updated !== null;
}
