// Choices the owner sees on the Calls page. Safe to import from the browser.

export const VOICE_OPTIONS = [
  {
    accent: "american",
    age: "Adult",
    description: "Clear, professional, calm, caring and empathetic.",
    gender: "female",
    id: "flux-alexis-en",
    label: "Alexis",
  },
  {
    accent: "american",
    age: "Adult",
    description: "Clear, professional, calm and caring.",
    gender: "female",
    id: "flux-elise-en",
    label: "Elise",
  },
  {
    accent: "american",
    age: "Young adult",
    description: "Clear, professional and caring. Good for financial services.",
    gender: "female",
    id: "flux-haley-en",
    label: "Haley",
  },
  {
    accent: "american",
    age: "Young adult",
    description: "Warm, clear and calm. Good for customer service.",
    gender: "female",
    id: "flux-sienna-en",
    label: "Sienna",
  },
  {
    accent: "british",
    age: "Young adult",
    description: "Friendly, energetic and thoughtful.",
    gender: "male",
    id: "flux-kit-en",
    label: "Kit",
  },
  {
    accent: "american",
    age: "Adult",
    description: "Clear, calm, professional and sincere.",
    gender: "male",
    id: "flux-miles-en",
    label: "Miles",
  },
  {
    accent: "british",
    age: "Adult",
    description: "Warm, friendly and trustworthy.",
    gender: "male",
    id: "flux-colin-en",
    label: "Colin",
  },
  {
    accent: "american",
    age: "Mature",
    description: "Deep, confident and calm.",
    gender: "male",
    id: "flux-cliff-en",
    label: "Cliff",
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
