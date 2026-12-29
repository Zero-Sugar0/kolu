// Builds the Deepgram think.provider block for a managed model. Pure, so calls
// and meetings send the same shape.

export type ThinkChoice = {
  model: string;
  provider: string;
};

// Verified on live Deepgram Voice Agent sessions with the production meeting
// and phone-call configs. These model ids must not receive temperature:
// Anthropic returns 400 "`temperature` is deprecated for this model."
// OpenAI gpt-5.5 returns 400 "Unsupported value: 'temperature' does not
// support 0.5 with this model. Only the default (1) value is supported."
const MODELS_WITHOUT_TEMPERATURE = new Set([
  "claude-haiku-5-5",
  "claude-sonnet-5",
  "claude-sonnet-5-5",
  "gpt-5.5",
]);

// These OpenAI models fail tool calls unless reasoning is turned off:
// "On this model, function tools conflict with the default 'reasoning_effort'
// in Chat Completions. To disable reasoning in Chat, set 'reasoning_effort'
// to 'none'." Deepgram Settings reject reasoning_effort; the Voice Agent
// field is agent.think.provider.reasoning_mode.
const OPENAI_REASONING_NONE_MODELS = new Set([
  "gpt-6-luna",
  "gpt-6.1-terra",
  "gpt-5.6-luna",
  "gpt-5.6-terra",
]);

export function thinkProviderConfig(
  choice: ThinkChoice,
  temperature = 0.5
): Record<string, unknown> {
  const provider: Record<string, unknown> = {
    model: choice.model,
    type: choice.provider,
  };
  if (!MODELS_WITHOUT_TEMPERATURE.has(choice.model)) {
    provider.temperature = temperature;
  }
  if (
    choice.provider === "open_ai" &&
    OPENAI_REASONING_NONE_MODELS.has(choice.model)
  ) {
    // Deepgram Voice Agent Settings: agent.think.provider.reasoning_mode.
    provider.reasoning_mode = "none";
  }
  // Managed Gemini needs an explicit Google API version. AI Studio has the
  // broadest model coverage on Deepgram's global endpoint.
  if (choice.provider === "google") {
    provider.version = "ai-studio-v1beta";
  }
  return provider;
}
