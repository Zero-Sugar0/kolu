import { DEEPGRAM_SPEAK_URL } from "@/lib/voice/preview-request";
import { FALLBACK_GREETING, voiceFor } from "@/lib/voice/prompt";

// The sample line an owner hears from an agent card. It is the greeting a caller hears
// on an inbound call: the agent's own greeting, cut to the same length a call uses, or
// the standard greeting when the agent has none. Spoken in the agent's own voice.
export const SAMPLE_MAX_CHARS = 2000;

export function agentSampleText(greeting: string): string {
  const text = greeting.trim().slice(0, SAMPLE_MAX_CHARS).trim();
  return text || FALLBACK_GREETING;
}

// The Deepgram request for one sample. Pure, so tests can check it without calling
// Deepgram. An agent saved with an old voice uses the default voice, as calls do.
export function buildAgentSampleRequest(input: {
  greeting: string;
  voice: string;
}): { body: string; url: string } {
  const query = new URLSearchParams({
    encoding: "mp3",
    model: voiceFor(input.voice),
  });
  return {
    body: JSON.stringify({ text: agentSampleText(input.greeting) }),
    url: `${DEEPGRAM_SPEAK_URL}?${query.toString()}`,
  };
}

// Limits how often one owner can ask for samples, so a click storm cannot run up
// Deepgram usage. In memory and per server instance: a guard, not a quota.
export const SAMPLES_PER_MINUTE = 20;

export function takeSampleSlot(
  ownerId: string,
  now: number,
  log: Map<string, number[]>
): boolean {
  const recent = (log.get(ownerId) ?? []).filter((at) => now - at < 60_000);
  if (recent.length >= SAMPLES_PER_MINUTE) {
    log.set(ownerId, recent);
    return false;
  }
  recent.push(now);
  log.set(ownerId, recent);
  return true;
}
