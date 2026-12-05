// Choices the owner sees on the Calls page. Safe to import from the browser.

export const VOICE_OPTIONS = [
  {
    description: "Clear, professional, calm, caring and empathetic.",
    id: "flux-alexis-en",
    label: "Alexis",
    tone: "Adult, female, American",
  },
  {
    description: "Clear, professional, calm and caring.",
    id: "flux-elise-en",
    label: "Elise",
    tone: "Adult, female, American",
  },
  {
    description: "Clear, professional and caring. Good for financial services.",
    id: "flux-haley-en",
    label: "Haley",
    tone: "Young adult, female, American",
  },
  {
    description: "Warm, clear and calm. Good for customer service.",
    id: "flux-sienna-en",
    label: "Sienna",
    tone: "Young adult, female, American",
  },
  {
    description: "Friendly, energetic and thoughtful.",
    id: "flux-kit-en",
    label: "Kit",
    tone: "Young adult, male, British",
  },
  {
    description: "Clear, calm, professional and sincere.",
    id: "flux-miles-en",
    label: "Miles",
    tone: "Adult, male, American",
  },
  {
    description: "Warm, friendly and trustworthy.",
    id: "flux-colin-en",
    label: "Colin",
    tone: "Adult, male, British",
  },
  {
    description: "Deep, confident and calm.",
    id: "flux-cliff-en",
    label: "Cliff",
    tone: "Mature, male, American",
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
    description: "Fast, low latency.",
    label: "GPT-4.1 mini",
    model: "gpt-4.1-mini",
    provider: "open_ai",
  },
  {
    description: "Fastest and simplest answers.",
    label: "GPT-4.1 nano",
    model: "gpt-4.1-nano",
    provider: "open_ai",
  },
  {
    description: "Google's fast model.",
    label: "Gemini 2.5 Flash",
    model: "gemini-2.5-flash",
    provider: "google",
  },
] as const;

export const DEFAULT_VOICE = "flux-alexis-en";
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
