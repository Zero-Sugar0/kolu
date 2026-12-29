// Address rules for verified contacts. Pure, so tests can check them without the database.

export const E164 = /^\+[1-9]\d{6,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ContactAddress = {
  addressKey: string;
  addressKind: "email" | "phone";
};

export function normalizeEmail(
  value: string | null | undefined
): string | null {
  const email = value?.trim().toLowerCase() ?? "";
  return EMAIL.test(email) ? email : null;
}

export function normalizePhone(
  value: string | null | undefined
): string | null {
  const phone = value?.trim() ?? "";
  return E164.test(phone) ? phone : null;
}

export function normalizeAddress(
  value: string | null | undefined
): ContactAddress | null {
  const email = normalizeEmail(value);
  if (email) {
    return { addressKey: email, addressKind: "email" };
  }
  const phone = normalizePhone(value);
  if (phone) {
    return { addressKey: phone, addressKind: "phone" };
  }
  return null;
}

export function callCounterpartyNumber(input: {
  direction: string;
  fromNumber: string;
  toNumber: string;
}): string | null {
  return normalizePhone(
    input.direction === "inbound" ? input.fromNumber : input.toNumber
  );
}

const LEAD_PHONE_KEYS = [
  "e164",
  "mobile",
  "phone",
  "phoneNumber",
  "phone_number",
  "telephone",
] as const;

function phonesFromUnknown(value: unknown, into: Set<string>) {
  if (typeof value === "string") {
    const phone = normalizePhone(value);
    if (phone) {
      into.add(phone);
    }
    return;
  }
  if (!Array.isArray(value)) {
    return;
  }
  for (const item of value) {
    if (typeof item === "string") {
      const phone = normalizePhone(item);
      if (phone) {
        into.add(phone);
      }
    }
  }
}

// Reads E.164 phones stored on a lead profile. A name or a local number is
// never turned into an address.
export function phonesFromLeadProfile(profile: unknown): string[] {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    return [];
  }
  const row = profile as Record<string, unknown>;
  const found = new Set<string>();
  for (const key of LEAD_PHONE_KEYS) {
    phonesFromUnknown(row[key], found);
  }
  return [...found];
}

export function contactNeedsVerifiedEmail(input: {
  emails: string[];
  phones: string[];
}): boolean {
  return input.phones.length > 0 && input.emails.length === 0;
}

type CalendarAttendee = {
  email: string;
  name: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function attendeeFromUnknown(value: unknown): CalendarAttendee | null {
  const row = asRecord(value);
  if (!row) {
    return null;
  }
  const googleEmail = normalizeEmail(
    typeof row.email === "string" ? row.email : null
  );
  if (googleEmail) {
    const name =
      typeof row.displayName === "string"
        ? row.displayName
        : typeof row.name === "string"
          ? row.name
          : null;
    return { email: googleEmail, name };
  }
  const nested = asRecord(row.emailAddress);
  const outlookEmail = normalizeEmail(
    typeof nested?.address === "string" ? nested.address : null
  );
  if (!outlookEmail) {
    return null;
  }
  return {
    email: outlookEmail,
    name: typeof nested?.name === "string" ? nested.name : null,
  };
}

// Reads attendee emails from a Google or Outlook calendar event payload.
// Names alone are ignored: an address is never inferred from a name.
export function attendeesFromCalendarPayload(
  payload: unknown
): CalendarAttendee[] {
  const root = asRecord(payload);
  const data = asRecord(root?.data) ?? root;
  const raw = asRecord(data?.raw) ?? data;
  const list = Array.isArray(raw?.attendees)
    ? raw.attendees
    : Array.isArray(data?.attendees)
      ? data.attendees
      : [];
  const seen = new Set<string>();
  const attendees: CalendarAttendee[] = [];
  for (const item of list) {
    const attendee = attendeeFromUnknown(item);
    if (!attendee || seen.has(attendee.email)) {
      continue;
    }
    seen.add(attendee.email);
    attendees.push(attendee);
  }
  return attendees;
}
