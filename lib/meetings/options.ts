export const MEETING_MODELS = [
  { id: "openai/gpt-6-luna", label: "GPT-6 Luna", provider: "open_ai" },
  { id: "anthropic/claude-haiku-5.5", label: "Claude Haiku 5.5", provider: "open_ai" },
  { id: "google/gemini-4-neon", label: "Gemini Neon", provider: "open_ai" },
  { id: "spacexai/grok-4.7", label: "Grok 4.7", provider: "open_ai" },
  { id: "deepseek/deepseek-v3.2", label: "DeepSeek V3.2", provider: "open_ai" },
] as const;

export const MEETING_VOICES = [
  { id: "flux-alexis-en", label: "Alexis", detail: "American · Professional and calm" },
  { id: "flux-hannah-en", label: "Hannah", detail: "American · Clear and thoughtful" },
  { id: "flux-kit-en", label: "Kit", detail: "British · Friendly and composed" },
  { id: "flux-cliff-en", label: "Cliff", detail: "American · Deep and confident" },
  { id: "flux-sienna-en", label: "Sienna", detail: "American · Warm and professional" },
  { id: "flux-cole-en", label: "Cole", detail: "American · Friendly and energetic" },
  { id: "flux-brooke-en", label: "Brooke", detail: "American · Intelligent and upbeat" },
  { id: "flux-colin-en", label: "Colin", detail: "British · Clear and measured" },
  { id: "flux-gemma-en", label: "Gemma", detail: "British · Warm and articulate" },
  { id: "flux-haley-en", label: "Haley", detail: "American · Bright and conversational" },
  { id: "flux-miles-en", label: "Miles", detail: "American · Relaxed and natural" },
] as const;

export type MeetingModelId = (typeof MEETING_MODELS)[number]["id"];
export type MeetingVoiceId = (typeof MEETING_VOICES)[number]["id"];

export function isMeetingModel(value: unknown): value is MeetingModelId {
  return typeof value === "string" && MEETING_MODELS.some((model) => model.id === value);
}

export function isMeetingVoice(value: unknown): value is MeetingVoiceId {
  return typeof value === "string" && MEETING_VOICES.some((voice) => voice.id === value);
}
