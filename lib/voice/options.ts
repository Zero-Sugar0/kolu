// Choices the owner sees on the Calls page. Safe to import from the browser.

// The accents and genders the voice picker can show.
export type VoiceAccent =
  | "american"
  | "australian"
  | "british"
  | "canadian"
  | "indian"
  | "irish";

export type VoiceGender = "female" | "male";

// One Deepgram Flux voice. Age and description are optional: the English catalog gives
// accent and gender for every voice, and a character description for some.
export type VoiceOption = {
  accent: VoiceAccent;
  age?: string;
  description?: string;
  featured: boolean;
  gender: VoiceGender;
  id: string;
  label: string;
};

export const VOICE_OPTIONS: readonly VoiceOption[] = [
  {
    accent: "american",
    age: "Adult",
    description: "Clear, professional, calm, caring and empathetic.",
    featured: false,
    gender: "female",
    id: "flux-alexis-en",
    label: "Alexis",
  },
  {
    accent: "american",
    age: "Adult",
    description: "Clear, professional, calm and caring.",
    featured: false,
    gender: "female",
    id: "flux-elise-en",
    label: "Elise",
  },
  {
    accent: "american",
    age: "Young adult",
    description: "Clear, professional and caring. Good for financial services.",
    featured: false,
    gender: "female",
    id: "flux-haley-en",
    label: "Haley",
  },
  {
    accent: "american",
    age: "Young adult",
    description: "Warm, clear and calm. Good for customer service.",
    featured: true,
    gender: "female",
    id: "flux-sienna-en",
    label: "Sienna",
  },
  {
    accent: "british",
    age: "Young adult",
    description: "Friendly, energetic and thoughtful.",
    featured: false,
    gender: "male",
    id: "flux-kit-en",
    label: "Kit",
  },
  {
    accent: "american",
    age: "Adult",
    description: "Clear, calm, professional and sincere.",
    featured: false,
    gender: "male",
    id: "flux-miles-en",
    label: "Miles",
  },
  {
    accent: "british",
    age: "Adult",
    description: "Warm, friendly and trustworthy.",
    featured: false,
    gender: "male",
    id: "flux-colin-en",
    label: "Colin",
  },
  {
    accent: "american",
    age: "Mature",
    description: "Deep, confident and calm.",
    featured: true,
    gender: "male",
    id: "flux-cliff-en",
    label: "Cliff",
  },
  {
    accent: "american",
    featured: true,
    gender: "female",
    id: "flux-heather-en",
    label: "Heather",
  },
  {
    accent: "american",
    featured: true,
    gender: "male",
    id: "flux-jordan-en",
    label: "Jordan",
  },
  {
    accent: "american",
    featured: true,
    gender: "female",
    id: "flux-jess-en",
    label: "Jess",
  },
  {
    accent: "british",
    featured: true,
    gender: "male",
    id: "flux-warren-en",
    label: "Warren",
  },
  {
    accent: "american",
    featured: true,
    gender: "male",
    id: "flux-cole-en",
    label: "Cole",
  },
  {
    accent: "american",
    featured: true,
    gender: "female",
    id: "flux-hannah-en",
    label: "Hannah",
  },
  {
    accent: "british",
    featured: true,
    gender: "male",
    id: "flux-sean-en",
    label: "Sean",
  },
  {
    accent: "british",
    featured: true,
    gender: "female",
    id: "flux-florence-en",
    label: "Florence",
  },
  {
    accent: "australian",
    featured: true,
    gender: "male",
    id: "flux-ross-en",
    label: "Ross",
  },
  {
    accent: "australian",
    featured: true,
    gender: "female",
    id: "flux-tegan-en",
    label: "Tegan",
  },
  {
    accent: "irish",
    featured: true,
    gender: "female",
    id: "flux-maeve-en",
    label: "Maeve",
  },
  {
    accent: "indian",
    featured: true,
    gender: "male",
    id: "flux-rohan-en",
    label: "Rohan",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-alicia-en",
    label: "Alicia",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-bree-en",
    label: "Bree",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-brittany-en",
    label: "Brittany",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-brooke-en",
    label: "Brooke",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-denise-en",
    label: "Denise",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-diane-en",
    label: "Diane",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-gina-en",
    label: "Gina",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-holly-en",
    label: "Holly",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-kelsey-en",
    label: "Kelsey",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-meghan-en",
    label: "Meghan",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-paige-en",
    label: "Paige",
  },
  {
    accent: "american",
    featured: false,
    gender: "female",
    id: "flux-tara-en",
    label: "Tara",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-bruce-en",
    label: "Bruce",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-clark-en",
    label: "Clark",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-dennis-en",
    label: "Dennis",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-drew-en",
    label: "Drew",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-donovan-en",
    label: "Donovan",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-elijah-en",
    label: "Elijah",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-marcus-en",
    label: "Marcus",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-russ-en",
    label: "Russ",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-steve-en",
    label: "Steve",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-wade-en",
    label: "Wade",
  },
  {
    accent: "american",
    featured: false,
    gender: "male",
    id: "flux-wes-en",
    label: "Wes",
  },
  {
    accent: "british",
    featured: false,
    gender: "female",
    id: "flux-claire-en",
    label: "Claire",
  },
  {
    accent: "british",
    featured: false,
    gender: "female",
    id: "flux-gemma-en",
    label: "Gemma",
  },
  {
    accent: "british",
    featured: false,
    gender: "female",
    id: "flux-harriet-en",
    label: "Harriet",
  },
  {
    accent: "british",
    featured: false,
    gender: "female",
    id: "flux-nasreen-en",
    label: "Nasreen",
  },
  {
    accent: "british",
    featured: false,
    gender: "female",
    id: "flux-steph-en",
    label: "Steph",
  },
  {
    accent: "british",
    featured: false,
    gender: "male",
    id: "flux-jack-en",
    label: "Jack",
  },
  {
    accent: "british",
    featured: false,
    gender: "male",
    id: "flux-rufus-en",
    label: "Rufus",
  },
  {
    accent: "british",
    featured: false,
    gender: "male",
    id: "flux-tanner-en",
    label: "Tanner",
  },
  {
    accent: "irish",
    featured: false,
    gender: "male",
    id: "flux-conor-en",
    label: "Conor",
  },
  {
    accent: "canadian",
    featured: false,
    gender: "male",
    id: "flux-hal-en",
    label: "Hal",
  },
  {
    accent: "australian",
    featured: false,
    gender: "female",
    id: "flux-sharon-en",
    label: "Sharon",
  },
];

// The brains a call can use. Each model name and provider type must match Deepgram's
// managed list (GET /v1/agent/settings/think/models). Deepgram hosts these models, so
// no provider key is sent with a call. Checked by lib/voice/think-options.test.ts.
export const THINK_OPTIONS = [
  {
    description: "Fast and steady on the phone. Recommended.",
    label: "Claude Haiku 5.5",
    model: "claude-haiku-5-5",
    provider: "anthropic",
  },
  {
    description: "Fast, and already proven on calls.",
    label: "Claude Haiku 4.5",
    model: "claude-haiku-4-5",
    provider: "anthropic",
  },
  {
    description: "Balanced quality and speed for longer calls.",
    label: "Claude Sonnet 4.6",
    model: "claude-sonnet-4-6",
    provider: "anthropic",
  },
  {
    description: "Stronger reasoning for complex calls.",
    label: "Claude Sonnet 5.5",
    model: "claude-sonnet-5-5",
    provider: "anthropic",
  },
  {
    description: "Fast, low latency.",
    label: "GPT-4.1 mini",
    model: "gpt-4.1-mini",
    provider: "open_ai",
  },
  {
    description: "OpenAI's efficient model for focused calls.",
    label: "GPT-6 Luna",
    model: "gpt-6-luna",
    provider: "open_ai",
  },
  {
    description: "OpenAI's model for capable everyday calls.",
    label: "GPT-6.1 Terra",
    model: "gpt-6.1-terra",
    provider: "open_ai",
  },
  {
    description: "Google's lightweight, fast model.",
    label: "Gemini 3.5 Flash Lite",
    model: "gemini-3.5-flash-lite",
    provider: "google",
  },
  {
    description: "NVIDIA's lightweight model.",
    label: "Nemotron 3.5 Lightning",
    model: "nvidia/nemotron-3.5-lightning-30b-a3b",
    provider: "nvidia",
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
