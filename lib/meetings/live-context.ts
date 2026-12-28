import type { MeetingChatMessage, MeetingParticipant } from "@/lib/db/schema";
import { chatSummary } from "@/lib/meetings/chat";
import { rosterSummary } from "@/lib/meetings/roster";

export function meetingLiveContext(input: {
  chat: MeetingChatMessage[];
  lastSpeaker?: string;
  participants: MeetingParticipant[];
}): string {
  return [
    rosterSummary(input.participants, input.lastSpeaker),
    chatSummary(input.chat),
  ]
    .filter(Boolean)
    .join("\n\n");
}
