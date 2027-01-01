// Pull an email a participant stated, or that appears next to their name.
// A name alone is never turned into an address.

import { normalizeEmail } from "@/lib/followups/contact-rules";

const EMAIL_IN_TEXT = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export type StatedEmail = {
  email: string;
  speaker: string | null;
};

export function emailsInText(text: string): string[] {
  const found = text.match(EMAIL_IN_TEXT) ?? [];
  const unique: string[] = [];
  for (const raw of found) {
    const email = normalizeEmail(raw);
    if (email && !unique.includes(email)) {
      unique.push(email);
    }
  }
  return unique;
}

export function statedEmailsFromLines(
  lines: { speaker?: string | null; text?: string | null }[]
): StatedEmail[] {
  const stated: StatedEmail[] = [];
  for (const line of lines) {
    const text = line.text?.trim() ?? "";
    if (!text) {
      continue;
    }
    for (const email of emailsInText(text)) {
      stated.push({
        email,
        speaker: line.speaker?.trim() || null,
      });
    }
  }
  return stated;
}
