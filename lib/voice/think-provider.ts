// Builds the Deepgram think.provider block for a managed model. Pure, so calls
// and meetings send the same shape.

export type ThinkChoice = {
  model: string;
  provider: string;
};

// Verified on live Deepgram Voice Agent sessions: these Anthropic models
// reject `temperature`. Anthropic returns 400 invalid_request_error:
// "`temperature` is deprecated for this model."
const VERIFIED_ANTHROPIC_TEMPERATURE_REJECTING_MODELS = new Set([
  "claude-haiku-5-5",
  "claude-sonnet-5",
  "claude-sonnet-5-5",
]);

// Claude 5-generation ids: claude-*-5 and claude-*-5-*, including opus-5
// variants. Claude 4.x ids such as claude-haiku-4-5 and claude-sonnet-4-6
// still accept temperature.
const CLAUDE_5_GENERATION_MODEL = /^claude-[a-z0-9]+-5(?:-|$)/;

// Named check for Anthropic models that reject think.provider.temperature.
export function anthropicRejectsTemperature(model: string): boolean {
  return (
    VERIFIED_ANTHROPIC_TEMPERATURE_REJECTING_MODELS.has(model) ||
    CLAUDE_5_GENERATION_MODEL.test(model)
  );
}

export function thinkProviderConfig(
  choice: ThinkChoice,
  temperature = 0.5
): Record<string, unknown> {
  const provider: Record<string, unknown> = {
    model: choice.model,
    type: choice.provider,
  };
  // Anthropic 400: "`temperature` is deprecated for this model."
  if (
    choice.provider !== "anthropic" ||
    !anthropicRejectsTemperature(choice.model)
  ) {
    provider.temperature = temperature;
  }
  // Managed Gemini needs an explicit Google API version. AI Studio has the
  // broadest model coverage on Deepgram's global endpoint.
  if (choice.provider === "google") {
    provider.version = "ai-studio-v1beta";
  }
  return provider;
}
