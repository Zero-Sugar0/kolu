// Countries Yed can sell phone numbers in. US and Canada share the +1 NANP, so
// area codes are any three digits and Twilio decides whether that code exists
// in the chosen country. Safe to import from the browser.

export const NUMBER_COUNTRIES = ["US", "CA"] as const;

export type NumberCountry = (typeof NUMBER_COUNTRIES)[number];

export type NumberKind = "local" | "tollFree";

export const DEFAULT_NUMBER_COUNTRY: NumberCountry = "US";

export const NUMBER_COUNTRY_LABEL: Record<NumberCountry, string> = {
  CA: "Canada",
  US: "United States",
};

export const NUMBER_COUNTRY_OPTION_LABEL: Record<NumberCountry, string> = {
  CA: "Canada (CA)",
  US: "United States (US)",
};

const AREA_CODE_HINT: Record<NumberCountry, string> = {
  CA: "e.g. 416, 604, 514",
  US: "e.g. 415, 212, 305",
};

// Assigned NANP toll-free area codes. Searching one of these uses Twilio's
// TollFree inventory; every other three-digit code searches Local.
const TOLL_FREE_AREA_CODES = new Set([
  "800",
  "833",
  "844",
  "855",
  "866",
  "877",
  "888",
]);

const NANP_E164 = /^\+1\d{10}$/;

export function isNumberCountry(value: string): value is NumberCountry {
  return (NUMBER_COUNTRIES as readonly string[]).includes(value);
}

// Empty or missing values default to the United States so older clients keep
// working. Anything else that is not US or CA is rejected.
export function parseNumberCountry(
  value: string | null | undefined
): NumberCountry | null {
  if (value === null || value === undefined) {
    return DEFAULT_NUMBER_COUNTRY;
  }
  const trimmed = value.trim().toUpperCase();
  if (trimmed === "") {
    return DEFAULT_NUMBER_COUNTRY;
  }
  return isNumberCountry(trimmed) ? trimmed : null;
}

export function numberCountryLabel(country: NumberCountry): string {
  return NUMBER_COUNTRY_LABEL[country];
}

export function areaCodePlaceholder(country: NumberCountry): string {
  return AREA_CODE_HINT[country];
}

export function isNanpAreaCode(value: string): boolean {
  return /^\d{3}$/.test(value);
}

export function isTollFreeAreaCode(value: string): boolean {
  return TOLL_FREE_AREA_CODES.has(value);
}

export function numberKindFromAreaCode(
  areaCode: string | undefined
): NumberKind {
  return areaCode && isTollFreeAreaCode(areaCode) ? "tollFree" : "local";
}

export function isNanpE164(value: string): boolean {
  return NANP_E164.test(value);
}

export function areaCodeFromE164(e164: string): string | null {
  if (!isNanpE164(e164)) {
    return null;
  }
  return e164.slice(2, 5);
}

export function numberKindFromE164(e164: string): NumberKind {
  const areaCode = areaCodeFromE164(e164);
  return numberKindFromAreaCode(areaCode ?? undefined);
}

export function numberKindLabel(kind: NumberKind): string {
  return kind === "tollFree" ? "Toll-free" : "Local";
}
