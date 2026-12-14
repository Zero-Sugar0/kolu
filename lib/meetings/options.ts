import { VOICE_OPTIONS } from "@/lib/voice/options";

export const MEETING_MODELS = [
  { id: "openai/gpt-6-luna", label: "GPT-6 Luna", provider: "open_ai" },
  {
    id: "anthropic/claude-haiku-5.5",
    label: "Claude Haiku 5.5",
    provider: "open_ai",
  },
  { id: "google/gemini-4-neon", label: "Gemini Neon", provider: "open_ai" },
  { id: "spacexai/grok-4.7", label: "Grok 4.7", provider: "open_ai" },
  { id: "deepseek/deepseek-v3.2", label: "DeepSeek V3.2", provider: "open_ai" },
] as const;

// The meeting voices are the same Deepgram Flux voices as the calls, so a voice sounds the
// same in a meeting as on a call. "detail" is the line the voice picker shows under a name.
export const MEETING_VOICES = VOICE_OPTIONS.map((voice) => ({
  detail: [
    voice.accentLabel ?? voice.accent.replace(/^\w/, (c) => c.toUpperCase()),
    voice.description ??
      `${voice.gender === "female" ? "Female" : "Male"} voice`,
  ].join(" · "),
  id: voice.id,
  label: voice.label,
}));

export type MeetingModelId = (typeof MEETING_MODELS)[number]["id"];
export type MeetingVoiceId = (typeof MEETING_VOICES)[number]["id"];

export function isMeetingModel(value: unknown): value is MeetingModelId {
  return (
    typeof value === "string" &&
    MEETING_MODELS.some((model) => model.id === value)
  );
}

export function isMeetingVoice(value: unknown): value is MeetingVoiceId {
  return (
    typeof value === "string" &&
    MEETING_VOICES.some((voice) => voice.id === value)
  );
}

/**
 * Conservative defaults for Yed's meeting-specific conversational behavior.
 * Recall forwards this provider block to Deepgram's Voice Agent Settings.
 */
export const MEETING_THINK_LIVE_PROVIDER = {
  agent_backchannel_sensitivity: 0.3,
  frustration_max_count: 2,
  presence_check_interval_ms: 8000,
  presence_check_max_count: 1,
  restricted_terms: ["human", "transfer"],
  type: "deepgram",
  version: "v1",
} as const;
