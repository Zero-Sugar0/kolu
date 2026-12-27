const freeChatModelId = "nvidia/nemotron-3.5-lightning-free";

// GPT-6 Luna is the default production model. Most chat models accept images.
// The free model is for tests and title generation only.
export const FREE_CHAT_MODEL = freeChatModelId;
export const DEFAULT_CHAT_MODEL = "openai/gpt-6-luna";

export const titleModel = {
  description: "Free-tier model for title generation",
  gatewayOrder: ["nvidia"],
  id: freeChatModelId,
  name: "Nemotron 3.5 Lightning Free",
  provider: "nvidia",
};

export type ModelCapabilities = {
  tools: boolean;
  vision: boolean;
  reasoning: boolean;
};

// Credit tier of a model. Cost multiplier and plan access come from the tier, see
// docs/billing/chat-credits.md. A model without a tier is not on any plan.
export type ModelTier = "cheap" | "mid" | "premium" | "frontier";

export type ChatModel = {
  tier?: ModelTier;
  id: string;
  name: string;
  provider: string;
  description: string;
  gatewayOrder?: string[];
  reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high";
};

// Provider-specific reasoning settings, keyed by the model's provider.
// The AI Gateway forwards each entry to the provider that serves the request.
// Models without an entry rely on the provider's default reasoning behavior.
export function getReasoningProviderOptions(
  model: ChatModel | undefined
): Record<string, Record<string, unknown>> {
  if (!model) {
    return {};
  }
  const effort = model.reasoningEffort ?? "medium";
  switch (model.provider) {
    case "openai":
      return {
        openai: {
          reasoningEffort: effort,
          ...(model.id.startsWith("openai/gpt-oss")
            ? {}
            : { reasoningSummary: "detailed" }),
        },
      };
    case "google":
      return { google: { thinkingConfig: { includeThoughts: true } } };
    case "anthropic":
      return { anthropic: { thinking: { type: "adaptive" } } };
    case "spacexai":
      // Vercel AI Gateway forwards xAI's native reasoning effort to Grok 4.7.
      return { xai: { reasoningEffort: model.reasoningEffort ?? "high" } };
    default:
      return {};
  }
}

export const chatModels: ChatModel[] = [
  {
    description: "Anthropic's fast, efficient model with adaptive reasoning",
    id: "anthropic/claude-haiku-5.5",
    name: "Claude Haiku 5.5",
    provider: "anthropic",
    tier: "cheap",
  },
  {
    description: "Anthropic's most capable model for complex reasoning",
    id: "anthropic/claude-opus-5.6",
    name: "Claude Opus 5.6",
    provider: "anthropic",
    tier: "premium",
  },
  {
    description: "Anthropic's most capable model for complex reasoning",
    id: "anthropic/claude-opus-5.5",
    name: "Claude Opus 5.5",
    provider: "anthropic",
    tier: "premium",
  },
  {
    description: "Anthropic's flagship model balancing intelligence and speed",
    id: "anthropic/claude-sonnet-5.6",
    name: "Claude Sonnet 5.6",
    provider: "anthropic",
    tier: "mid",
  },
  {
    description: "Anthropic's flagship model balancing intelligence and speed",
    id: "anthropic/claude-sonnet-5.5",
    name: "Claude Sonnet 5.5",
    provider: "anthropic",
    tier: "mid",
  },
  {
    description: "Fast DeepSeek model for quick answers",
    id: "deepseek/deepseek-v4.1-flash-1214-ultrafast",
    name: "DeepSeek V4.1 Flash Ultrafast",
    provider: "deepseek",
    tier: "cheap",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "deepseek/deepseek-v4.1-flash-1017",
    name: "DeepSeek V4.1 Flash",
    provider: "deepseek",
    tier: "cheap",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "google/gemini-4-argon",
    name: "Gemini 4 Argon",
    provider: "google",
    tier: "premium",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "google/gemini-4-carbon",
    name: "Gemini 4 Carbon",
    provider: "google",
    tier: "premium",
  },
  {
    description: "Google's latest Gemini flagship model",
    id: "google/gemini-4-neon",
    name: "Gemini 4 Neon",
    provider: "google",
    tier: "premium",
  },
  {
    description: "Google's fast Gemini 3.8 Flash model",
    id: "google/gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    provider: "google",
    tier: "mid",
  },
  {
    description: "Google's Gemini 4 Hydrogen model",
    id: "google/gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    provider: "google",
    tier: "mid",
  },
  {
    description: "Anthropic's frontier Claude model for the hardest work",
    id: "anthropic/claude-fable-5.2",
    name: "Claude Fable 5.2",
    provider: "anthropic",
    tier: "frontier",
  },
  {
    description: "Cheap Nvidia Nemotron model with vision",
    id: "nvidia/nemotron-3.5-super-vl",
    name: "Nemotron 3.5 Super VL",
    provider: "nvidia",
    tier: "cheap",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "google/gemini-helium",
    name: "Gemini Helium",
    provider: "google",
    tier: "mid",
  },
  {
    description: "Large open-source fallback model",
    gatewayOrder: ["fireworks", "bedrock"],
    id: "openai/gpt-oss-120b",
    name: "GPT OSS 120B",
    provider: "openai",
    reasoningEffort: "low",
    tier: "cheap",
  },
  {
    description: "Compact open-source reasoning fallback model",
    gatewayOrder: ["groq", "bedrock"],
    id: "openai/gpt-oss-20b",
    name: "GPT OSS 20B",
    provider: "openai",
    reasoningEffort: "low",
    tier: "cheap",
  },
  {
    description:
      "OpenAI's efficient reasoning model for focused, high-volume tasks",
    id: "openai/gpt-6-luna",
    name: "GPT-6 Luna",
    provider: "openai",
    tier: "cheap",
  },
  {
    description: "OpenAI's latest flagship model with advanced reasoning",
    id: "openai/gpt-6.1-sol",
    name: "GPT-6.1 Sol",
    provider: "openai",
    tier: "mid",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "openai/gpt-6.2-astra",
    name: "GPT-6.2 Astra",
    provider: "openai",
    tier: "frontier",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "openai/gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    provider: "openai",
    tier: "mid",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "openai/gpt-6.3-astra",
    name: "GPT-6.3 Astra",
    provider: "openai",
    tier: "frontier",
  },
  {
    description:
      "Advanced reasoning model for coding and long-running agent work",
    gatewayOrder: ["xai"],
    id: "spacexai/grok-4.6",
    name: "Grok 4.6",
    provider: "spacexai",
    reasoningEffort: "high",
    tier: "mid",
  },
  {
    description: "Advanced model for coding and professional knowledge work",
    gatewayOrder: ["xai"],
    id: "spacexai/grok-4.7",
    name: "Grok 4.7",
    provider: "spacexai",
    reasoningEffort: "high",
    tier: "mid",
  },
  {
    description: "Fast, low-cost model from Moonshot",
    id: "moonshotai/kimi-k3.2-flash",
    name: "Kimi K3.2 Flash",
    provider: "moonshotai",
    tier: "cheap",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "moonshotai/kimi-k3.1-pro",
    name: "Kimi K3.1 Pro",
    provider: "moonshotai",
    tier: "mid",
  },
  {
    description: "Has vision and reasoning and tool calling",
    id: "meta/muse-spark-1.3",
    name: "Muse Spark 1.3",
    provider: "meta",
    tier: "cheap",
  },
  {
    description:
      "Mistral's natively multimodal model with reasoning and vision",
    id: "mistral/mistral-large-4",
    name: "Mistral Large 4",
    provider: "mistral",
    tier: "cheap",
  },
  {
    description: "Free-tier reasoning model with tool use",
    gatewayOrder: ["nvidia"],
    id: freeChatModelId,
    name: "Nemotron 3.5 Lightning Free",
    provider: "nvidia",
    tier: "cheap",
  },
];

export async function getCapabilities(): Promise<
  Record<string, ModelCapabilities>
> {
  const results = await Promise.all(
    chatModels.map(async (model) => {
      try {
        const res = await fetch(
          `https://ai-gateway.vercel.sh/v1/models/${model.id}/endpoints`,
          { next: { revalidate: 86_400 } }
        );
        if (!res.ok) {
          return [model.id, { reasoning: false, tools: false, vision: false }];
        }

        const json = await res.json();
        const endpoints = json.data?.endpoints ?? [];
        const params = new Set(
          endpoints.flatMap(
            (e: { supported_parameters?: string[] }) =>
              e.supported_parameters ?? []
          )
        );
        const inputModalities = new Set(
          json.data?.architecture?.input_modalities ?? []
        );

        return [
          model.id,
          {
            reasoning: params.has("reasoning"),
            tools: params.has("tools"),
            vision: inputModalities.has("image"),
          },
        ];
      } catch {
        return [model.id, { reasoning: false, tools: false, vision: false }];
      }
    })
  );

  return Object.fromEntries(results);
}

export const isDemo = process.env.IS_DEMO === "1";

type GatewayModel = {
  id: string;
  name: string;
  type?: string;
  tags?: string[];
};

export type GatewayModelWithCapabilities = ChatModel & {
  capabilities: ModelCapabilities;
};

export async function getAllGatewayModels(): Promise<
  GatewayModelWithCapabilities[]
> {
  try {
    const res = await fetch("https://ai-gateway.vercel.sh/v1/models", {
      next: { revalidate: 86_400 },
    });
    if (!res.ok) {
      return [];
    }

    const json = await res.json();
    return (json.data ?? [])
      .filter((m: GatewayModel) => m.type === "language")
      .map((m: GatewayModel) => ({
        capabilities: {
          reasoning: m.tags?.includes("reasoning") ?? false,
          tools: m.tags?.includes("tool-use") ?? false,
          vision: m.tags?.includes("vision") ?? false,
        },
        description: "",
        id: m.id,
        name: m.name,
        provider: m.id.split("/")[0],
      }));
  } catch {
    return [];
  }
}

export function getActiveModels(): ChatModel[] {
  return chatModels;
}

export const allowedModelIds = new Set(chatModels.map((m) => m.id));

// Unattended loops (events, recipes, daily check, channels, autopilot, timers,
// follow-ups) use the production default unless UNATTENDED_CHAT_MODEL names
// another model from this registry.
export function unattendedModelId(): string {
  const configured = process.env.UNATTENDED_CHAT_MODEL?.trim();
  if (configured && allowedModelIds.has(configured)) {
    return configured;
  }
  return DEFAULT_CHAT_MODEL;
}

export const modelsByProvider = chatModels.reduce(
  (acc, model) => {
    if (!acc[model.provider]) {
      acc[model.provider] = [];
    }
    acc[model.provider].push(model);
    return acc;
  },
  {} as Record<string, ChatModel[]>
);

export type ModelAvailability = "healthy" | "impacted" | "unknown";

type GatewayEndpoint = {
  provider_name?: string;
  status?: number;
  uptime_last_15m?: number;
  uptime_last_1h?: number;
  latency_last_1h?: {
    p50?: number;
    p95?: number;
  };
};

const PROVIDER_IMPACTED_UPTIME_THRESHOLD = 99;
const PROVIDER_IMPACTED_P50_MS = 10_000;
const PROVIDER_IMPACTED_P95_MS = 30_000;

function isEndpointImpacted(endpoint: GatewayEndpoint) {
  return (
    (endpoint.status !== undefined && endpoint.status !== 0) ||
    (endpoint.uptime_last_15m !== undefined &&
      endpoint.uptime_last_15m < PROVIDER_IMPACTED_UPTIME_THRESHOLD) ||
    (endpoint.uptime_last_1h !== undefined &&
      endpoint.uptime_last_1h < PROVIDER_IMPACTED_UPTIME_THRESHOLD) ||
    (endpoint.latency_last_1h?.p50 !== undefined &&
      endpoint.latency_last_1h.p50 > PROVIDER_IMPACTED_P50_MS) ||
    (endpoint.latency_last_1h?.p95 !== undefined &&
      endpoint.latency_last_1h.p95 > PROVIDER_IMPACTED_P95_MS)
  );
}

export async function getModelAvailability(
  modelId: string
): Promise<ModelAvailability> {
  const model = chatModels.find((item) => item.id === modelId);

  if (!model) {
    return "unknown";
  }

  try {
    const res = await fetch(
      `https://ai-gateway.vercel.sh/v1/models/${model.id}/endpoints`,
      { next: { revalidate: 60 } }
    );
    if (!res.ok) {
      return "unknown";
    }

    const json = await res.json();
    const endpoints = (json.data?.endpoints ?? []) as GatewayEndpoint[];

    if (endpoints.length === 0) {
      return "unknown";
    }

    return endpoints.some(isEndpointImpacted) ? "impacted" : "healthy";
  } catch {
    return "unknown";
  }
}
