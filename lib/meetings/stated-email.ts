import type { MeetingParticipant } from "@/lib/db/schema";
import { normalizeEmail } from "@/lib/followups/contact-rules";
import { UNKNOWN_NAME } from "@/lib/meetings/roster";

const WRITTEN_EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const SPOKEN_EMAIL =
  /\b([a-z0-9]+(?:\s+(?:dot|point)\s+[a-z0-9]+)*)\s+at\s+([a-z0-9]+(?:\s+(?:dot|point)\s+[a-z0-9]+)+)\b/i;
const CONFIRM =
  /\b(yes|yeah|yep|correct|that's right|that is right|confirmed)\b/i;
const OWN_ADDRESS =
  /\b(my email|my address|send (?:it |the recap |the materials )?to me|email me|reach me)\b/i;
const OTHER_PERSON = /\b(send (?:it |this |the recap )?to|for)\s+[a-z]/i;
const DECLINE =
  /\b(no thanks|no thank you|don't send|do not send|don't email|do not email|rather not|no email|prefer not)\b/i;

export type StatedEmailChannel = "chat" | "speech";

export function writtenEmails(text: string): string[] {
  const found = text.match(WRITTEN_EMAIL) ?? [];
  return [
    ...new Set(
      found
        .map((value) => normalizeEmail(value))
        .filter((value): value is string => Boolean(value))
    ),
  ];
}

export function spokenEmail(text: string): string | null {
  const match = text.toLowerCase().match(SPOKEN_EMAIL);
  if (!match?.[1] || !match[2]) {
    return null;
  }
  const local = match[1].replaceAll(/\s+(?:dot|point)\s+/g, ".");
  const domain = match[2].replaceAll(/\s+(?:dot|point)\s+/g, ".");
  if (!(local.includes(".") || local.length >= 2) || !domain.includes(".")) {
    return null;
  }
  return normalizeEmail(`${local}@${domain}`);
}

export function isEmailConfirmation(text: string): boolean {
  return CONFIRM.test(text) && writtenEmails(text).length === 0;
}

export function chatEmailIsOwn(text: string, speaker: string): boolean {
  if (OWN_ADDRESS.test(text)) {
    return true;
  }
  const first = speaker.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const emails = writtenEmails(text);
  if (emails.length !== 1 || !first) {
    return false;
  }
  const local = emails[0]?.split("@")[0] ?? "";
  if (OTHER_PERSON.test(text) && !local.includes(first)) {
    return false;
  }
  return local.includes(first);
}

export function isEmailDecline(text: string): boolean {
  return DECLINE.test(text);
}

function findParticipant(
  roster: MeetingParticipant[],
  input: { participantId?: number | null; speaker: string }
): MeetingParticipant | undefined {
  if (typeof input.participantId === "number") {
    const byId = roster.find((person) => person.id === input.participantId);
    if (byId) {
      return byId;
    }
  }
  const needle = input.speaker.trim().toLowerCase();
  return roster.find((person) => person.name.trim().toLowerCase() === needle);
}

function replacePerson(
  roster: MeetingParticipant[],
  next: MeetingParticipant
): MeetingParticipant[] {
  return [...roster.filter((person) => person.id !== next.id), next];
}

export function applyStatedEmail(input: {
  botName: string;
  channel: StatedEmailChannel;
  participantId?: number | null;
  roster: MeetingParticipant[];
  speaker: string;
  text: string;
}): {
  roster: MeetingParticipant[];
  saved: { email: string; name: string } | null;
} {
  const speaker = input.speaker.trim();
  if (
    !speaker ||
    speaker === input.botName.trim() ||
    speaker === UNKNOWN_NAME
  ) {
    return { roster: input.roster, saved: null };
  }
  const person = findParticipant(input.roster, {
    participantId: input.participantId,
    speaker,
  });
  if (!person || person.emailDeclined) {
    return { roster: input.roster, saved: null };
  }

  if (isEmailDecline(input.text)) {
    return {
      roster: replacePerson(input.roster, {
        ...person,
        emailDeclined: true,
        pendingSpokenEmail: null,
      }),
      saved: null,
    };
  }

  if (
    input.channel === "speech" &&
    person.pendingSpokenEmail &&
    isEmailConfirmation(input.text)
  ) {
    const email = normalizeEmail(person.pendingSpokenEmail);
    if (!email) {
      return { roster: input.roster, saved: null };
    }
    return {
      roster: replacePerson(input.roster, {
        ...person,
        pendingSpokenEmail: null,
        preferredEmail: email,
      }),
      saved: { email, name: person.name },
    };
  }

  const written = writtenEmails(input.text);
  if (written.length > 1) {
    return { roster: input.roster, saved: null };
  }
  const email =
    written[0] ?? (input.channel === "speech" ? spokenEmail(input.text) : null);
  if (!email) {
    return { roster: input.roster, saved: null };
  }

  if (input.channel === "speech") {
    return {
      roster: replacePerson(input.roster, {
        ...person,
        pendingSpokenEmail: email,
      }),
      saved: null,
    };
  }

  if (!chatEmailIsOwn(input.text, person.name)) {
    return { roster: input.roster, saved: null };
  }

  return {
    roster: replacePerson(input.roster, {
      ...person,
      pendingSpokenEmail: null,
      preferredEmail: email,
    }),
    saved: { email, name: person.name },
  };
}
