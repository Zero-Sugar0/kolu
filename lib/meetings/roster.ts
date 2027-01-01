import type { MeetingParticipant } from "@/lib/db/schema";
import { participantEmailFromRecall } from "@/lib/meetings/participant-email";

type ParticipantEvent = {
  email?: string | null;
  id?: number | string;
  name?: string | null;
  type?: string;
};

// The name used when Recall does not give one. It is never shown to people.
export const UNKNOWN_NAME = "Participant";

function participantFlags(person: MeetingParticipant | undefined): {
  screenshareOn: boolean;
  speaking: boolean;
  webcamOn: boolean;
} {
  return {
    screenshareOn: person?.screenshareOn ?? false,
    speaking: person?.speaking ?? false,
    webcamOn: person?.webcamOn ?? false,
  };
}

function sameParticipant(
  left: MeetingParticipant,
  right: MeetingParticipant
): boolean {
  return (
    left.name === right.name &&
    left.present === right.present &&
    (left.email ?? null) === (right.email ?? null) &&
    (left.preferredEmail ?? null) === (right.preferredEmail ?? null) &&
    (left.pendingSpokenEmail ?? null) === (right.pendingSpokenEmail ?? null) &&
    Boolean(left.emailDeclined) === Boolean(right.emailDeclined) &&
    Boolean(left.speaking) === Boolean(right.speaking) &&
    Boolean(left.webcamOn) === Boolean(right.webcamOn) &&
    Boolean(left.screenshareOn) === Boolean(right.screenshareOn)
  );
}

function nextEmail(
  event: ParticipantEvent,
  existing: MeetingParticipant | undefined
): string | null {
  return (
    participantEmailFromRecall({ email: event.email }) ??
    existing?.email ??
    null
  );
}

// Applies one Recall participant event to the list of people in the meeting.
// The bot itself is left out. Join events usually have no email; update events
// can add one after Recall matches the calendar invite.
export function applyParticipantEvent(
  roster: MeetingParticipant[],
  event: ParticipantEvent,
  botName: string
): MeetingParticipant[] {
  const id = Number(event.id);
  if (event.id === undefined || event.id === null || !Number.isFinite(id)) {
    return roster;
  }
  const name = (event.name ?? "").trim();
  if (name && name === botName.trim()) {
    return roster;
  }
  const existing = roster.find((person) => person.id === id);
  const flags = participantFlags(existing);
  let present = existing?.present ?? true;
  if (event.type === "participant_events.join") {
    present = true;
  } else if (event.type === "participant_events.leave") {
    present = false;
    flags.speaking = false;
    flags.webcamOn = false;
    flags.screenshareOn = false;
  } else if (event.type === "participant_events.speech_on") {
    present = existing?.present ?? true;
    flags.speaking = true;
  } else if (event.type === "participant_events.speech_off") {
    flags.speaking = false;
  } else if (event.type === "participant_events.webcam_on") {
    present = existing?.present ?? true;
    flags.webcamOn = true;
  } else if (event.type === "participant_events.webcam_off") {
    flags.webcamOn = false;
  } else if (event.type === "participant_events.screenshare_on") {
    present = existing?.present ?? true;
    flags.screenshareOn = true;
  } else if (event.type === "participant_events.screenshare_off") {
    flags.screenshareOn = false;
  }
  const email = nextEmail(event, existing);
  const next: MeetingParticipant = {
    ...(email ? { email } : {}),
    ...(existing?.emailDeclined ? { emailDeclined: true } : {}),
    id,
    name: name || existing?.name || UNKNOWN_NAME,
    ...(existing?.pendingSpokenEmail
      ? { pendingSpokenEmail: existing.pendingSpokenEmail }
      : {}),
    ...(existing?.preferredEmail
      ? { preferredEmail: existing.preferredEmail }
      : {}),
    present,
    screenshareOn: flags.screenshareOn,
    speaking: flags.speaking,
    webcamOn: flags.webcamOn,
  };
  if (existing && sameParticipant(existing, next)) {
    return roster;
  }
  return [...roster.filter((person) => person.id !== id), next];
}

export function applyParticipantEmail(
  roster: MeetingParticipant[],
  input: {
    email?: string | null;
    id?: number | string | null;
    name?: string | null;
  }
): MeetingParticipant[] {
  const email = participantEmailFromRecall({ email: input.email });
  if (!email) {
    return roster;
  }
  const id = Number(input.id);
  const name = (input.name ?? "").trim().toLowerCase();
  const hasId = Number.isFinite(id);
  const nameMatches = name
    ? roster.filter((person) => person.name.trim().toLowerCase() === name)
    : [];
  let changed = false;
  const next = roster.map((person) => {
    const idMatch = hasId && person.id === id;
    const uniqueNameMatch =
      !hasId && nameMatches.length === 1 && nameMatches[0]?.id === person.id;
    if (!(idMatch || uniqueNameMatch) || person.email === email) {
      return person;
    }
    changed = true;
    return { ...person, email };
  });
  return changed ? next : roster;
}

function namedPresent(roster: MeetingParticipant[]): MeetingParticipant[] {
  return roster.filter(
    (person) => person.present && person.name !== UNKNOWN_NAME
  );
}

function namesWhere(
  roster: MeetingParticipant[],
  predicate: (person: MeetingParticipant) => boolean
): string[] {
  return namedPresent(roster)
    .filter(predicate)
    .map((person) => person.name);
}

// What the agent is told before each reply: who is here and who spoke last.
export function rosterSummary(
  roster: MeetingParticipant[],
  lastSpeaker: string | undefined
): string {
  const here = namedPresent(roster).map((person) => person.name);
  const speaking = namesWhere(roster, (person) => Boolean(person.speaking));
  const cameras = namesWhere(roster, (person) => Boolean(person.webcamOn));
  const screens = namesWhere(roster, (person) => Boolean(person.screenshareOn));
  const lines: string[] = [];
  if (here.length > 0) {
    lines.push(`People in the meeting now: ${here.join(", ")}.`);
  }
  if (speaking.length > 0) {
    lines.push(`Currently speaking: ${speaking.join(", ")}.`);
  }
  if (cameras.length > 0) {
    lines.push(`Camera on: ${cameras.join(", ")}.`);
  }
  if (screens.length > 0) {
    lines.push(`Sharing a screen: ${screens.join(", ")}.`);
  }
  if (lastSpeaker && lastSpeaker !== UNKNOWN_NAME) {
    lines.push(
      `The most recent speaker is ${lastSpeaker}. Answer them by their first name when it fits.`
    );
  }
  if (lines.length > 0) {
    lines.push(
      "Use people's first names now and then, naturally, not on every turn. When several people are here, make clear which person you are answering."
    );
  }
  return lines.join("\n");
}
