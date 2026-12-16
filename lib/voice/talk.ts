import type { CallConfig } from "@/lib/voice/prompt";

// The in-browser talk test. It runs the agent's own call configuration, so the owner
// hears what callers will hear. It never gets tools: `functions` is always empty, so
// a talk test cannot change the business's data. Pure, so it can be tested without a
// browser or Deepgram.

export const TALK_URL = "wss://agent.deepgram.com/v1/agent/converse";
export const TALK_SAMPLE_RATE = 16_000;

// The Settings message Deepgram's Voice Agent API expects (see "Configure the Voice
// Agent"). Field names follow the API: snake_case, and tool definitions only under
// agent.think.functions. The talk test has no tools, so it sends none.
export type TalkSettings = {
  agent: {
    greeting: string;
    listen: Record<string, unknown>;
    speak: Record<string, unknown>;
    think: { prompt: string; provider: Record<string, unknown> };
    think_live: Record<string, unknown>;
  };
  audio: {
    input: { encoding: "linear16"; sample_rate: number };
    output: { encoding: "linear16"; sample_rate: number };
  };
  type: "Settings";
};

export function buildTalkSettings(config: CallConfig): TalkSettings {
  return {
    agent: {
      greeting: config.greeting,
      listen: config.listen,
      speak: config.speak,
      think: {
        prompt: config.think.prompt,
        provider: config.think.provider,
      },
      think_live: config.thinkLive,
    },
    audio: {
      input: { encoding: "linear16", sample_rate: TALK_SAMPLE_RATE },
      output: { encoding: "linear16", sample_rate: TALK_SAMPLE_RATE },
    },
    type: "Settings",
  };
}

// Microphone samples (-1..1) to 16-bit PCM, which Deepgram takes as linear16.
export function floatToInt16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    out[i] = Math.round(clamped < 0 ? clamped * 0x80_00 : clamped * 0x7f_ff);
  }
  return out;
}

// Agent audio (16-bit PCM) back to samples the browser can play.
export function int16ToFloat(samples: Int16Array): Float32Array {
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const value = samples[i] ?? 0;
    out[i] = value / (value < 0 ? 0x80_00 : 0x7f_ff);
  }
  return out;
}

export type TalkEvent =
  | { kind: "transcript"; role: "user" | "assistant"; text: string }
  | { kind: "interrupt" }
  | { kind: "error"; message: string };

// Reads one text message from the agent. Returns null for anything the panel does not
// show, so unknown or routine messages are ignored.
export function parseTalkEvent(raw: string): TalkEvent | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") {
    return null;
  }
  const event = data as Record<string, unknown>;
  switch (event.type) {
    case "ConversationText": {
      const text =
        typeof event.content === "string" ? event.content.trim() : "";
      if (!text) {
        return null;
      }
      const role = event.role === "user" ? "user" : "assistant";
      return { kind: "transcript", role, text };
    }
    case "UserStartedSpeaking":
      return { kind: "interrupt" };
    case "Error": {
      const message =
        typeof event.description === "string" && event.description
          ? event.description
          : "The agent reported an error.";
      return { kind: "error", message };
    }
    default:
      return null;
  }
}
