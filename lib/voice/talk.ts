import type { CallToolDefinition } from "@/lib/voice/call-tool-schema";
import type { CallConfig } from "@/lib/voice/prompt";

// The in-browser talk test. It runs the agent's own call configuration, with the same
// tools a phone call gets, so the owner can try the agent end to end. Tool calls run
// for real: a talk test creates tasks, sends notifications and acts in connected apps.
// The browser asks the owner to confirm that before the test starts. Pure, so it can be
// tested without a browser or Deepgram.

export const TALK_URL = "wss://agent.deepgram.com/v1/agent/converse";
export const TALK_SAMPLE_RATE = 16_000;

// The Settings message Deepgram's Voice Agent API expects. Field names follow the API:
// snake_case, and tool definitions under agent.think.functions.
export type TalkSettings = {
  agent: {
    greeting: string;
    listen: Record<string, unknown>;
    speak: Record<string, unknown>;
    think: {
      functions: CallToolDefinition[];
      prompt: string;
      provider: Record<string, unknown>;
    };
    think_live: Record<string, unknown>;
  };
  audio: {
    input: { encoding: "linear16"; sample_rate: number };
    output: { encoding: "linear16"; sample_rate: number };
  };
  type: "Settings";
};

export function buildTalkSettings(
  config: CallConfig,
  functions: CallToolDefinition[]
): TalkSettings {
  return {
    agent: {
      greeting: config.greeting,
      listen: config.listen,
      speak: config.speak,
      think: {
        functions,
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

export type TalkFunctionCall = { arguments: string; id: string; name: string };

export type TalkEvent =
  | { calls: TalkFunctionCall[]; kind: "functionCall" }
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
    case "FunctionCallRequest": {
      // Only the client-side tools are run here. Each one must be answered.
      const requests = Array.isArray(event.functions) ? event.functions : [];
      const calls = requests.flatMap((item): TalkFunctionCall[] => {
        const fn = item as Record<string, unknown>;
        if (fn.client_side !== true) {
          return [];
        }
        if (typeof fn.id !== "string" || typeof fn.name !== "string") {
          return [];
        }
        return [
          {
            arguments: typeof fn.arguments === "string" ? fn.arguments : "{}",
            id: fn.id,
            name: fn.name,
          },
        ];
      });
      return calls.length ? { calls, kind: "functionCall" } : null;
    }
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
