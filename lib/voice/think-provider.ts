// Builds the Deepgram think.provider block for a managed model. Pure, so calls
// and meetings send the same shape.

export type ThinkChoice = {
  model: string;
  provider: string;
};

export function thinkProviderConfig(
  choice: ThinkChoice,
  temperature = 0.5
): Record<string, unknown> {
  const provider: Record<string, unknown> = {
    model: choice.model,
    temperature,
    type: choice.provider,
  };
  // Managed Gemini needs an explicit Google API version. AI Studio has the
  // broadest model coverage on Deepgram's global endpoint.
  if (choice.provider === "google") {
    provider.version = "ai-studio-v1beta";
  }
  return provider;
}
