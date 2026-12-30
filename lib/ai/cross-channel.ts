import { SHARED_AGENT_DOCTRINE } from "@/lib/ai/doctrine";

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
  const scored = dropped
    .map((item, index) => {
      const text = item.text.replace(/\s+/g, " ").trim();
      const keep =
        /\b(decid|approv|invoice|plan|task|open|remain|id|uuid|follow[- ]?up)\b/i.test(
          text
        ) || item.role === "user";
      return { index, keep, role: item.role, text: text.slice(0, 240) };
    })
    .filter((item) => item.text.length > 0);
  const preferred = scored.filter((item) => item.keep);
  const chosen = (preferred.length > 0 ? preferred : scored).slice(-12);
  const lines = chosen.map((item) => `- ${item.role}: ${item.text}`);
  return [
    "Earlier conversation compacted so recent turns stay in view. Decisions, ids, and open work from the dropped turns:",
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
