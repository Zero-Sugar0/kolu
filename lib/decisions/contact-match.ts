import { decide } from "@/lib/decisions/client";
import {
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
import { CONTACT_MATCH_MIN } from "@/lib/decisions/thresholds";

export type AttendeeChoice = {
  email: string;
  name: string | null;
};

export async function matchParticipantToAttendee(input: {
  attendees: AttendeeChoice[];
  participantName: string;
}): Promise<string | null> {
  if (!isDecisionsEnabled() || isDecisionsShadowMode()) {
    return null;
  }
  const name = input.participantName.trim();
  if (!name || input.attendees.length === 0) {
    return null;
  }
  const choices = [
    ...input.attendees.slice(0, 254).map((attendee, choiceIndex) => ({
      description: attendee.name
        ? `${attendee.name} <${attendee.email}>`
        : attendee.email,
      value: `attendee-${choiceIndex}`,
    })),
    { description: "No attendee matches this participant.", value: "none" },
  ];
  const result = await decide({
    questions: [
      {
        choices,
        instructions:
          "Which calendar attendee is this meeting participant? Pick none if unsure. Do not invent an email.",
        name: "attendee",
        type: "choice",
      },
    ],
    state: `Participant display name: ${name}`,
  });
  if (!result.ok) {
    return null;
  }
  const answer = result.answers.attendee;
  if (
    answer?.type !== "choice" ||
    answer.choice === "none" ||
    answer.confidence < CONTACT_MATCH_MIN
  ) {
    return null;
  }
  const index = Number(answer.choice.replace("attendee-", ""));
  return input.attendees[index]?.email ?? null;
}
