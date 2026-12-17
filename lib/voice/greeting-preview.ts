// Plays an agent's own opening line in its voice. Pure, so the cache key, the request and the
// length limit are tested without calling Deepgram.

import { createHash } from "node:crypto";
import { PREVIEW_TEXT } from "@/lib/voice/preview-request";

export const GREETING_MAX_CHARS = 400;

// The opening line to speak: the agent's own greeting, trimmed and capped, or the sample sentence
// when the agent has no greeting yet.
export function greetingText(greeting: string): string {
  const trimmed = greeting.replace(/\s+/g, " ").trim();
  if (!trimmed) {
    return PREVIEW_TEXT;
  }
  return trimmed.length > GREETING_MAX_CHARS
    ? `${trimmed.slice(0, GREETING_MAX_CHARS - 1).trimEnd()}…`
    : trimmed;
}

// One cached file per voice and text, so a greeting is generated once and replayed for free.
export function greetingPathname(voice: string, text: string): string {
  const digest = createHash("sha256")
    .update(`${voice}\n${text}`)
    .digest("hex")
    .slice(0, 32);
  return `voice-greetings/${digest}.mp3`;
}

export function greetingSpeakRequest(
  voice: string,
  text: string
): { body: string; url: string } {
  const query = new URLSearchParams({ encoding: "mp3", model: voice });
  return {
    body: JSON.stringify({ text }),
    url: `https://api.deepgram.com/v2/speak?${query.toString()}`,
  };
}
