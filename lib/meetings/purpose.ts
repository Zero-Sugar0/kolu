import { PublicError } from "@/lib/public-error";

// Public meeting topic and private owner instructions. Pure, so join inputs
// and calendar titles can share the same limits.

export const MEETING_PURPOSE_MAX = 120;
export const MEETING_PURPOSE_INSTRUCTIONS_MAX = 2000;

const GENERIC_CALENDAR_TITLE = "Calendar meeting";
const TITLE_LINK =
  /https?:\/\/|www\.|meet\.google\.com|zoom\.us|teams\.microsoft\.com|webex\.com|gotomeeting\.com/i;

export function normalizeMeetingPurpose(value: unknown): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value !== "string") {
    throw new PublicError("Meeting topic must be text.");
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > MEETING_PURPOSE_MAX) {
    throw new PublicError(
      `Meeting topic must be ${MEETING_PURPOSE_MAX} characters or fewer.`
    );
  }
  return trimmed;
}

export function normalizeMeetingPurposeInstructions(
  value: unknown
): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value !== "string") {
    throw new PublicError("Instructions for Yed must be text.");
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > MEETING_PURPOSE_INSTRUCTIONS_MAX) {
    throw new PublicError(
      `Instructions for Yed must be ${MEETING_PURPOSE_INSTRUCTIONS_MAX} characters or fewer.`
    );
  }
  return trimmed;
}

// Calendar titles become the spoken topic only when they are a short, public
// name. Generic placeholders, links, and overly long titles stay unspoken.
export function calendarPurposeFromTitle(
  title: string | null | undefined
): string | null {
  const trimmed = title?.trim() ?? "";
  if (!trimmed || trimmed === GENERIC_CALENDAR_TITLE) {
    return null;
  }
  if (trimmed.length > MEETING_PURPOSE_MAX) {
    return null;
  }
  if (TITLE_LINK.test(trimmed)) {
    return null;
  }
  return trimmed;
}
