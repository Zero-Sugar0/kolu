import {
  DEFAULT_THINK,
  THINK_OPTIONS,
  VOICE_OPTIONS,
} from "@/lib/voice/options";

// The meeting models are the call models: Deepgram runs them, so a meeting and a call use the
// same models and the same tools. A model saved before this list resolves to the default.
export const MEETING_MODELS = THINK_OPTIONS.map((option) => ({
  id: option.model,
  label: option.label,
  provider: option.provider,
}));

export function resolveMeetingModel(value: unknown): {
  model: string;
  provider: string;
} {
  const option =
    THINK_OPTIONS.find((candidate) => candidate.model === value) ??
    DEFAULT_THINK;
  return { model: option.model, provider: option.provider };
}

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

export type MeetingModelId = string;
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
