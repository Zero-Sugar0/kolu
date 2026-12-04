import "server-only";

import { Composio } from "@composio/core";
import { AppsServiceError } from "@/lib/apps";

const API_ORIGIN = "https://backend.composio.dev/api/v3.1";
const WEBHOOK_EVENTS = [
  "composio.trigger.message",
  "composio.trigger.disabled",
  "composio.connected_account.expired",
  "composio.connected_account.activated",
];

type JsonRecord = Record<string, unknown>;

export function getPublicWebhookUrl() {
  const configuredBase =
    process.env.PUBLIC_API_BASE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : undefined);
  if (!configuredBase) {
    return null;
  }
  try {
    const base = new URL(configuredBase);
    if (
      base.protocol !== "https:" ||
      /^(localhost|127\.0\.0\.1)$/i.test(base.hostname)
    ) {
      return null;
    }
    return `${base.origin}${base.pathname.replace(/\/$/, "")}/api/webhooks/composio`;
  } catch {
    return null;
  }
}

function getComposioClient() {
  return new Composio({ apiKey: getApiKey() });
}

export async function getComposioWebhookStatus() {
  const configuredUrl = getPublicWebhookUrl();
  try {
    const composio = getComposioClient();
    const { items } = await composio.webhooks.subscriptions.list();
    const subscription =
      items.find((item) => item.webhookUrl === configuredUrl) ??
      items.find((item) => {
        try {
          const url = new URL(item.webhookUrl);
          return (
            url.protocol === "https:" &&
            !/^(localhost|127\.0\.0\.1|::1)$/i.test(url.hostname)
          );
        } catch {
          return false;
        }
      });
    return {
      enabledEvents: subscription?.enabledEvents ?? [],
      webhookUrl: subscription?.webhookUrl ?? configuredUrl,
    };
  } catch {
    return { enabledEvents: [], webhookUrl: configuredUrl };
  }
}

export async function getComposioWebhookUrl() {
  return (await getComposioWebhookStatus()).webhookUrl;
}

export async function ensureComposioWebhookSubscription() {
  const webhookUrl = await getComposioWebhookUrl();
  if (!webhookUrl) {
    throw new AppsServiceError(
      "Set PUBLIC_API_BASE_URL or configure a public HTTPS webhook URL in Composio before creating an event trigger.",
      503
    );
  }
  const composio = await getComposioClient();
  await composio.triggers.setWebhookSubscription({
    enabledEvents: WEBHOOK_EVENTS,
    webhookUrl,
  });
}

export type TriggerType = {
  slug: string;
  name: string;
  description: string;
  type: "webhook" | "poll";
  types: Array<"webhook" | "poll">;
  toolkit: { slug: string; name: string; logo?: string };
  config: JsonRecord;
  payload: JsonRecord;
  requiresWebhookEndpointSetup?: boolean;
};

export type TriggerInstance = {
  id: string;
  triggerName: string;
  triggerConfig: JsonRecord;
  connectedAccountId?: string;
  disabledAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  type?: string;
  pollingInterval?: number;
  fallbackReason?: string | null;
};

function getApiKey() {
  const value = process.env.COMPOSIO_API_KEY;
  if (!value) {
    throw new AppsServiceError(
      "Events are not configured. Add COMPOSIO_API_KEY to the project environment.",
      503
    );
  }
  return value;
}

async function composioRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
  } = {}
): Promise<T> {
  const response = await fetch(`${API_ORIGIN}${path}`, {
    cache: "no-store",
    headers: {
      "content-type": "application/json",
      "x-api-key": getApiKey(),
    },
    ...(options.method ? { method: options.method } : {}),
    ...(options.body === undefined
      ? {}
      : { body: JSON.stringify(options.body) }),
  });

  if (!response.ok) {
    const status =
      response.status === 401 || response.status === 403
        ? 503
        : response.status >= 500
          ? 503
          : response.status;
    throw new AppsServiceError(
      status === 503
        ? "Composio could not complete the Events request. Check the project connection and try again."
        : "That Events operation could not be completed.",
      status
    );
  }

  if (response.status === 204) {
    return {} as T;
  }
  return (await response.json()) as T;
}

function listFrom<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

async function getAllPages<T>(path: string, params: URLSearchParams) {
  const items: T[] = [];
  let cursor: string | null | undefined;
  for (let page = 0; page < 20; page += 1) {
    const nextParams = new URLSearchParams(params);
    if (cursor) {
      nextParams.set("cursor", cursor);
    }
    // biome-ignore lint/performance/noAwaitInLoops: Each cursor is returned by the preceding page.
    const result = await composioRequest<{
      items?: T[];
      next_cursor?: string | null;
    }>(`${path}?${nextParams.toString()}`);
    items.push(...listFrom<T>(result.items));
    cursor = result.next_cursor;
    if (!cursor) {
      return items;
    }
  }
  throw new AppsServiceError(
    "The Events catalog exceeded its supported page limit.",
    503
  );
}

function normalizeTriggerType(value: unknown): TriggerType | null {
  const item = value as JsonRecord;
  const toolkit = item.toolkit as JsonRecord | undefined;
  if (
    typeof item.slug !== "string" ||
    typeof item.name !== "string" ||
    !toolkit
  ) {
    return null;
  }
  const type = item.type === "poll" ? "poll" : "webhook";
  return {
    config: (item.config as JsonRecord | undefined) ?? {},
    description: typeof item.description === "string" ? item.description : "",
    name: item.name,
    payload: (item.payload as JsonRecord | undefined) ?? {},
    requiresWebhookEndpointSetup: Boolean(
      item.requires_webhook_endpoint_setup ?? item.requiresWebhookEndpointSetup
    ),
    slug: item.slug,
    toolkit: {
      logo: typeof toolkit.logo === "string" ? toolkit.logo : undefined,
      name:
        typeof toolkit.name === "string"
          ? toolkit.name
          : String(toolkit.slug ?? "App"),
      slug: String(toolkit.slug ?? ""),
    },
    type,
    types: listFrom<"webhook" | "poll">(item.types),
  };
}

function normalizeTriggerInstance(value: unknown): TriggerInstance | null {
  const item = value as JsonRecord;
  const id = item.id ?? item.trigger_id;
  const triggerName = item.trigger_name ?? item.triggerName;
  if (typeof id !== "string" || typeof triggerName !== "string") {
    return null;
  }
  const createdAt = item.created_at ?? item.createdAt;
  const updatedAt = item.updated_at ?? item.updatedAt;
  const pollingInterval = item.polling_interval ?? item.pollingInterval;
  return {
    createdAt: typeof createdAt === "string" ? createdAt : undefined,
    disabledAt: (item.disabled_at ?? item.disabledAt) as
      | string
      | null
      | undefined,
    fallbackReason: (item.fallback_reason ?? item.fallbackReason) as
      | string
      | null
      | undefined,
    id,
    pollingInterval:
      typeof pollingInterval === "number" ? pollingInterval : undefined,
    triggerConfig: (item.trigger_config ??
      item.triggerConfig ??
      {}) as JsonRecord,
    triggerName,
    type: typeof item.type === "string" ? item.type : undefined,
    updatedAt: typeof updatedAt === "string" ? updatedAt : undefined,
  };
}

function triggerQuery(userId: string) {
  return new URLSearchParams({
    limit: "50",
    show_disabled: "true",
    user_ids: userId,
  });
}

export async function getUserEvents(userId: string, toolkitSlugs: string[]) {
  const typeParams = new URLSearchParams({ limit: "50" });
  const [rawTypes, rawTriggers] = await Promise.all([
    getAllPages<unknown>("/triggers_types", typeParams),
    toolkitSlugs.length
      ? getAllPages<unknown>("/trigger_instances/active", triggerQuery(userId))
      : Promise.resolve([]),
  ]);
  return {
    connectedToolkitSlugs: toolkitSlugs,
    triggers: rawTriggers
      .map(normalizeTriggerInstance)
      .filter((item): item is TriggerInstance => item !== null),
    triggerTypes: rawTypes
      .map(normalizeTriggerType)
      .filter((item): item is TriggerType => item !== null),
  };
}

export function createUserTrigger({
  userId,
  slug,
  config,
  type,
  pollingInterval,
}: {
  userId: string;
  slug: string;
  config: JsonRecord;
  type?: "webhook" | "poll";
  pollingInterval?: number;
}) {
  return composioRequest<{ trigger_id?: string; id?: string }>(
    `/trigger_instances/${encodeURIComponent(slug)}/upsert`,
    {
      body: {
        trigger_config: config,
        user_id: userId,
        ...(type ? { type } : {}),
        ...(type === "poll" && pollingInterval
          ? { polling_interval: pollingInterval }
          : {}),
      },
      method: "POST",
    }
  );
}

async function assertUserOwnsTrigger(userId: string, triggerId: string) {
  const rawTriggers = await getAllPages<unknown>(
    "/trigger_instances/active",
    triggerQuery(userId)
  );
  const triggers = rawTriggers
    .map(normalizeTriggerInstance)
    .filter((item): item is TriggerInstance => item !== null);
  if (!triggers.some((trigger) => trigger.id === triggerId)) {
    throw new AppsServiceError(
      "This event trigger was not found for your account.",
      404
    );
  }
}

export async function updateUserTrigger(
  userId: string,
  triggerId: string,
  enabled: boolean
) {
  await assertUserOwnsTrigger(userId, triggerId);
  return composioRequest(
    `/trigger_instances/manage/${encodeURIComponent(triggerId)}`,
    {
      body: { status: enabled ? "enable" : "disable" },
      method: "PATCH",
    }
  );
}

export async function deleteUserTrigger(userId: string, triggerId: string) {
  await assertUserOwnsTrigger(userId, triggerId);
  return composioRequest(
    `/trigger_instances/manage/${encodeURIComponent(triggerId)}`,
    { method: "DELETE" }
  );
}
