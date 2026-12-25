// Which pages in a conversation are replaced by a later page with the same id.
// Pure, so the message list can compute it and the tests can check it.

import { pageIdFromToolOutput } from "./output";

type PartLike = {
  output?: unknown;
  state?: string;
  toolCallId?: string;
  type: string;
};
type MessageLike = { parts: PartLike[] };

// Returns the tool call ids of pages that a later page with the same id replaces.
export function supersededPageCallIds(messages: MessageLike[]): Set<string> {
  const latest = new Map<string, string>();
  const order: { callId: string; pageId: string }[] = [];
  for (const message of messages) {
    for (const part of message.parts) {
      if (part.type !== "tool-showPage" || part.state !== "output-available") {
        continue;
      }
      const pageId = pageIdFromToolOutput(part.output);
      if (typeof pageId !== "string" || !part.toolCallId) {
        continue;
      }
      order.push({ callId: part.toolCallId, pageId });
      latest.set(pageId, part.toolCallId);
    }
  }
  const hidden = new Set<string>();
  for (const { callId, pageId } of order) {
    if (latest.get(pageId) !== callId) {
      hidden.add(callId);
    }
  }
  return hidden;
}
