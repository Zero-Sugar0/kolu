// Pure helpers for the Calls number search: query parsing, Twilio URLs, and
// price lookup. The route and Twilio client call these so US and CA stay in
// one place.

import {
  isNanpAreaCode,
  type NumberCountry,
  type NumberKind,
  numberKindFromAreaCode,
  parseNumberCountry,
} from "@/lib/voice/number-country";

const TWILIO_API = "https://api.twilio.com/2010-04-01";
const TWILIO_PRICING = "https://pricing.twilio.com/v1/PhoneNumbers/Countries";

export type NumberSearchQuery = {
  areaCode?: string;
  contains?: string;
  country: NumberCountry;
  kind: NumberKind;
};

export type ParsedNumberSearch =
  | { ok: true; query: NumberSearchQuery }
  | { error: string; ok: false };

export function parseNumberSearchParams(
  params: URLSearchParams
): ParsedNumberSearch {
  const country = parseNumberCountry(params.get("country"));
  if (!country) {
    return { error: "Choose United States (US) or Canada (CA)", ok: false };
  }
  const areaCode = params.get("areaCode")?.replace(/\D/g, "") ?? "";
  const contains = params.get("contains")?.replace(/[^0-9A-Za-z]/g, "") ?? "";
  if (areaCode && !isNanpAreaCode(areaCode)) {
    return { error: "Area code must be three digits", ok: false };
  }
  if (contains.length > 10) {
    return { error: "Search for at most 10 characters", ok: false };
  }
  return {
    ok: true,
    query: {
      areaCode: areaCode || undefined,
      contains: contains || undefined,
      country,
      kind: numberKindFromAreaCode(areaCode || undefined),
    },
  };
}

export function availableNumbersUrl(
  accountSid: string,
  query: NumberSearchQuery
): string {
  const params = new URLSearchParams({ PageSize: "20", VoiceEnabled: "true" });
  if (query.areaCode) {
    params.set("AreaCode", query.areaCode);
  }
  if (query.contains) {
    params.set("Contains", query.contains);
  }
  const resource = query.kind === "tollFree" ? "TollFree" : "Local";
  return `${TWILIO_API}/Accounts/${accountSid}/AvailablePhoneNumbers/${query.country}/${resource}.json?${params}`;
}

export function numberPricingUrl(country: NumberCountry): string {
  return `${TWILIO_PRICING}/${country}`;
}

export function twilioPriceType(kind: NumberKind): string {
  return kind === "tollFree" ? "toll free" : "local";
}

export function priceCentsFromTwilio(
  prices: { base_price: string; number_type: string }[] | null | undefined,
  kind: NumberKind
): number | null {
  const match = prices?.find(
    (row) => row.number_type === twilioPriceType(kind)
  );
  const parsed = Number(match?.base_price);
  if (!(Number.isFinite(parsed) && parsed > 0)) {
    return null;
  }
  return Math.round(parsed * 100);
}
