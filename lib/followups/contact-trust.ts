// Which contact sources are trusted enough to mark an address verified.
// Pure, so tests can check the list without the database.

import type { ContactSource } from "@/lib/db/schema";

export const TRUSTED_CONTACT_SOURCES = [
  "call_number",
  "calendar_attendee",
  "existing_lead",
  "owner_confirmed",
  "recall_participant",
  "participant_stated",
] as const satisfies readonly ContactSource[];

const TRUSTED = new Set<string>(TRUSTED_CONTACT_SOURCES);

export function isTrustedContactSource(source: string): boolean {
  return TRUSTED.has(source);
}
