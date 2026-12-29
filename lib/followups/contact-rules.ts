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

export function recapMayAutoSend(input: {
  autoSendRecap: boolean;
  channel: "email" | "whatsapp" | "owner_task";
  knownVerified: boolean;
  newCommitmentsOnOwnerBehalf: boolean;
  newRecipients: boolean;
  sourceKind: "meeting" | "call";
  wasInInteraction: boolean;
}): boolean {
  if (!input.autoSendRecap) {
    return false;
  }
  if (input.sourceKind === "call") {
    return false;
  }
  if (input.channel !== "email") {
    return false;
  }
  if (
    input.newCommitmentsOnOwnerBehalf ||
    input.newRecipients ||
    !input.knownVerified ||
    !input.wasInInteraction
  ) {
    return false;
  }
  return true;
}
