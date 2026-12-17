// The business the owner's agents speak for. One profile per owner, shared by
// every agent and every call. Pure, so the browser and tests can import it.
export type AddressParts = {
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  country: string;
};

export type BusinessFacts = {
  // One line, formatted from addressParts. Voice agents read this.
  address: string;
  addressParts: AddressParts;
  // ISO 4217 code, such as USD. Every money figure the business sees uses it.
  currency: string;
  description: string;
  // The business's website domain, such as example.com. Research starts there.
  domain: string;
  hours: string;
  // What the business does, in a few words, such as "Bicycle repair".
  industry: string;
  name: string;
  policies: string;
};

export const EMPTY_ADDRESS: AddressParts = {
  city: "",
  country: "",
  line1: "",
  line2: "",
  state: "",
  zip: "",
};

export const EMPTY_BUSINESS: BusinessFacts = {
  address: "",
  addressParts: EMPTY_ADDRESS,
  currency: "",
  description: "",
  domain: "",
  hours: "",
  industry: "",
  name: "",
  policies: "",
};

// Every currency code the runtime knows, such as USD or GHS.
export function isCurrencyCode(value: string): boolean {
  try {
    return Intl.supportedValuesOf("currency").includes(value);
  } catch {
    return false;
  }
}

// One readable line: "1 Main St, Suite 4, Austin, TX 78701, United States".
export function formatAddress(parts: AddressParts): string {
  const cityState = [parts.city, parts.state].filter(Boolean).join(", ");
  const cityStateZip = [cityState, parts.zip].filter(Boolean).join(" ");
  return [parts.line1, parts.line2, cityStateZip, parts.country]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}

// A domain the research can use. Protocol, "www.", paths and case are removed;
// anything that is not a plain host name is refused.
export function normalizeDomain(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return "";
  }
  const withoutProtocol = trimmed.replace(/^[a-z]+:\/\//i, "");
  const host = withoutProtocol
    .split(/[/?#]/)[0]
    .toLowerCase()
    .replace(/^www\./, "");
  return /^(?=.{1,253}$)([a-z0-9-]+\.)+[a-z]{2,63}$/.test(host) ? host : null;
}

export const WEEK_DAYS = [
  ["mon", "Monday"],
  ["tue", "Tuesday"],
  ["wed", "Wednesday"],
  ["thu", "Thursday"],
  ["fri", "Friday"],
  ["sat", "Saturday"],
  ["sun", "Sunday"],
] as const;

export type WeekDay = (typeof WEEK_DAYS)[number][0];
export type DayHours = { open: string; close: string } | null;
export type WeekHours = Record<WeekDay, DayHours>;

// The starting point for an owner who has not set hours yet.
export const STARTER_WEEK: WeekHours = {
  fri: { close: "17:00", open: "09:00" },
  mon: { close: "17:00", open: "09:00" },
  sat: null,
  sun: null,
  thu: { close: "17:00", open: "09:00" },
  tue: { close: "17:00", open: "09:00" },
  wed: { close: "17:00", open: "09:00" },
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// The hours column holds the week as JSON. Anything else reads as no hours.
export function parseWeekHours(text: string): WeekHours {
  if (!text.trim()) {
    return STARTER_WEEK;
  }
  try {
    const value = JSON.parse(text) as Record<string, DayHours | undefined>;
    const week = {} as WeekHours;
    for (const [key] of WEEK_DAYS) {
      const day = value[key];
      week[key] =
        day && TIME.test(day.open) && TIME.test(day.close)
          ? { close: day.close, open: day.open }
          : null;
    }
    return week;
  } catch {
    return STARTER_WEEK;
  }
}

export function serializeWeekHours(week: WeekHours): string {
  return JSON.stringify(week);
}

export function formatClock(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  const period = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${period}`;
}

// One line per day, for the prompt. Empty when no hours are set.
export function describeWeekHours(text: string): string[] {
  if (!text.trim()) {
    return [];
  }
  const week = parseWeekHours(text);
  return WEEK_DAYS.map(([key, label]) => {
    const day = week[key];
    return day
      ? `${label} ${formatClock(day.open)} to ${formatClock(day.close)}`
      : `${label} closed`;
  });
}
