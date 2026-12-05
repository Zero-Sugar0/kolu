// Choices the owner sees on the Calls page. Safe to import from the browser.

export const VOICE_OPTIONS = [
  {
    description: "Calm, smooth and professional. Good for most businesses.",
    id: "aura-2-athena-en",
    label: "Athena",
    tone: "Mature, female",
  },
  {
    description: "Clear and confident, with a lot of energy.",
    id: "aura-2-asteria-en",
    label: "Asteria",
    tone: "Adult, female",
  },
  {
    description: "Casual and expressive. Good for customer service.",
    id: "aura-2-andromeda-en",
    label: "Andromeda",
    tone: "Adult, female",
  },
  {
    description: "Natural and clear, comfortable for long calls.",
    id: "aura-2-arcas-en",
    label: "Arcas",
    tone: "Adult, male",
  },
  {
    description: "Confident and relaxed.",
    id: "aura-2-apollo-en",
    label: "Apollo",
    tone: "Adult, male",
  },
  {
    description: "Warm and caring.",
    id: "aura-2-aries-en",
    label: "Aries",
    tone: "Adult, male",
  },
  {
    description: "Enthusiastic and friendly.",
    id: "aura-2-atlas-en",
    label: "Atlas",
    tone: "Mature, male",
  },
] as const;

export const THINK_OPTIONS = [
  {
    description: "Fast and steady on the phone. Recommended.",
    label: "Claude Haiku 4.5",
    model: "claude-haiku-4-5",
    provider: "anthropic",
  },
  {
    description: "Quick and inexpensive.",
    label: "GPT-4o mini",
    model: "gpt-4o-mini",
    provider: "open_ai",
  },
  {
    description: "Google's fast model.",
    label: "Gemini 2.5 Flash",
    model: "gemini-2.5-flash",
    provider: "google",
  },
] as const;

export const DEFAULT_VOICE = "aura-2-athena-en";
export const [DEFAULT_THINK] = THINK_OPTIONS;

export function thinkKey({
  model,
  provider,
}: {
  model: string;
  provider: string;
}): string {
  return `${provider}:${model}`;
}

export function formatCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    style: "currency",
  }).format(cents / 100);
}
