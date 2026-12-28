import type { MeetingChatMessage } from "@/lib/db/schema";
import { UNKNOWN_NAME } from "@/lib/meetings/roster";

const MAX_CHAT_MESSAGES = 200;
const MAX_CHAT_TEXT = 4000;

export type RecallChatEvent = {
  data?: {
    data?: {
      data?: { text?: string | null; to?: string | null } | null;
      participant?: { id?: number | string; name?: string | null };
      timestamp?: { absolute?: string; relative?: number };
    };
  };
  event?: string;
};

export function chatMessageFromRecallEvent(
  event: RecallChatEvent,
  webhookId?: string
): MeetingChatMessage | null {
  if (event.event !== "participant_events.chat_message") {
    return null;
  }
  const inner = event.data?.data;
  const text = inner?.data?.text?.trim() ?? "";
  if (!text) {
    return null;
  }
  const participantIdRaw = inner?.participant?.id;
  const participantId =
    typeof participantIdRaw === "number"
      ? participantIdRaw
      : Number(participantIdRaw);
  const receivedAt =
    inner?.timestamp?.absolute &&
    !Number.isNaN(Date.parse(inner.timestamp.absolute))
      ? new Date(inner.timestamp.absolute).toISOString()
      : new Date().toISOString();
  const speaker = inner?.participant?.name?.trim() || UNKNOWN_NAME;
  const to = inner?.data?.to?.trim() || null;
  const id =
    webhookId ??
    `${Number.isFinite(participantId) ? participantId : "speaker"}-${receivedAt}-${text.slice(0, 24)}`;
  return {
    id,
    participantId: Number.isFinite(participantId) ? participantId : null,
    receivedAt,
    speaker,
    text: text.slice(0, MAX_CHAT_TEXT),
    to,
  };
}

export function appendChatMessage(
  current: MeetingChatMessage[],
  message: MeetingChatMessage
): MeetingChatMessage[] {
  if (current.some((item) => item.id === message.id)) {
    return current;
  }
  return [...current, message].slice(-MAX_CHAT_MESSAGES);
}

export function chatSummary(messages: MeetingChatMessage[]): string {
  if (messages.length === 0) {
    return "";
  }
  const lines = messages.slice(-12).map((message) => {
    const audience =
      message.to && message.to !== "everyone" ? ` (to ${message.to})` : "";
    return `${message.speaker}${audience}: ${message.text}`;
  });
  return [
    "Recent meeting chat. People may type instead of speaking, so read this before you answer:",
    ...lines,
  ].join("\n");
}
