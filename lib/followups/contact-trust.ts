// Which contact sources are trusted enough to mark an address verified.
// Pure, so tests can check the list without the database.

import type { ContactSource } from "@/lib/db/schema";

// A Recall email and a Jev or fuzzy name match stay suggestions. An owner-
// confirmed name mapping is trusted because the owner already checked it.
export const TRUSTED_CONTACT_SOURCES = [
  "call_number",
  "calendar_attendee",
  "existing_lead",
  "owner_confirmed",
  "participant_stated",
  "name_mapping",
] as const satisfies readonly ContactSource[];

export const UNTRUSTED_CONTACT_SOURCES = [
  "recall_email",
] as const satisfies readonly ContactSource[];

const TRUSTED = new Set<string>(TRUSTED_CONTACT_SOURCES);

export function isTrustedContactSource(source: string): boolean {
  return TRUSTED.has(source);
}
