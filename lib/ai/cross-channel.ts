import { SHARED_AGENT_DOCTRINE } from "@/lib/ai/doctrine";
import { MEMORY_POLICY } from "@/lib/business/memory-policy";

// Shared kernel so chat, channels, events, missions, recipes, calls and
// meetings start from the same business context and recent work.

export const CHANNEL_HISTORY_MESSAGES = 80;

export type CrossChannelSummary = {
  channel: string;
  summary: string;
  when: string;
};

export function compactDroppedHistory(
  dropped: { role: string; text: string }[]
): string {
  if (dropped.length === 0) {
    return "";
  }
  const lines = dropped.slice(-12).map((item) => {
    const text = item.text.replace(/\s+/g, " ").trim().slice(0, 240);
    return `- ${item.role}: ${text}`;
  });
  return [
    "Earlier conversation compacted so recent turns stay in view. Critical facts from the dropped turns:",
    ...lines,
  ].join("\n");
}

export function renderCrossChannelContext(input: {
  memoryFiles?: { description: string; name: string }[];
  recent?: CrossChannelSummary[];
}): string {
  const files = input.memoryFiles ?? [];
  const recent = input.recent ?? [];
  const fileLines =
    files.length === 0
      ? "No memory files yet."
      : files
          .map((file) =>
            file.description
              ? `- ${file.name}: ${file.description}`
              : `- ${file.name}`
          )
          .join("\n");
  const recentLines =
    recent.length === 0
      ? "No recent cross-channel events recorded."
      : recent
          .slice(-8)
          .map((item) => `- ${item.when} ${item.channel}: ${item.summary}`)
          .join("\n");
  return [
    SHARED_AGENT_DOCTRINE,
    MEMORY_POLICY,
    "Memory files (read with readMemoryFile when the task needs them):",
    fileLines,
    "Recent work across chat, channels, calls, meetings, missions and events:",
    recentLines,
  ].join("\n");
}

export function spokenSharedKernel(): string {
  return [
    "You share the same business memory as chat, channels, missions and meetings.",
    "Short durable facts go in business memory. Longer notes go in memory files. Policies, prices, hours, and FAQs stay in the knowledge base. Never save secrets, card numbers, one-time codes, raw message bodies, or approval logs.",
    "Search the knowledge base with knowledgeSearch before stating a policy, price, hours rule or FAQ answer.",
    "Only say an action is done after a tool result confirms it.",
  ].join(" ");
}
