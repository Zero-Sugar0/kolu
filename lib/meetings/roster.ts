import type { MeetingParticipant } from "@/lib/db/schema";

type ParticipantEvent = {
  id?: number | string;
  name?: string | null;
  type?: string;
};

// The name used when Recall does not give one. It is never shown to people.
export const UNKNOWN_NAME = "Participant";

// Applies one Recall participant event to the list of people in the meeting.
// The bot itself is left out.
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
  let present = existing?.present ?? true;
  if (event.type === "participant_events.join") {
    present = true;
  } else if (event.type === "participant_events.leave") {
    present = false;
  }
  const next: MeetingParticipant = {
    id,
    name: name || existing?.name || UNKNOWN_NAME,
    present,
  };
  if (
    existing &&
    existing.name === next.name &&
    existing.present === next.present
  ) {
    return roster;
  }
  return [...roster.filter((person) => person.id !== id), next];
}

// What the agent is told before each reply: who is here and who spoke last.
export function rosterSummary(
  roster: MeetingParticipant[],
  lastSpeaker: string | undefined
): string {
  const here = roster
    .filter((person) => person.present && person.name !== UNKNOWN_NAME)
    .map((person) => person.name);
  const lines: string[] = [];
  if (here.length > 0) {
    lines.push(`People in the meeting now: ${here.join(", ")}.`);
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
