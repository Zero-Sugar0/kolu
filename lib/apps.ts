import "server-only";

import { Composio } from "@composio/core";

const API_ORIGIN = "https://backend.composio.dev/api/v3.1";
const CATALOG_LIMIT = 100;
const PAGE_SIZE = 25;

type ApiRecord = Record<string, unknown>;

type ToolkitRecord = ApiRecord & {
  slug: string;
  name: string;
};

type AuthConfigDetailsRecord = ApiRecord & {
  mode?: string;
};

type ManagedAuthRecord = ApiRecord & {
  managed_app_id?: string;
  mode?: string;
  is_default?: boolean;
};

type ConnectedAccountRecord = ApiRecord & {
  status?: string;
  toolkit?: { slug?: string };
};

export type AppCatalogItem = {
  slug: string;
  name: string;
  description: string;
  category: string;
  logoUrl: string | null;
  toolCount: number | null;
  requiresConnection: boolean | null;
  canConnect: boolean;
  connectedAccountCount: number;
};

export type AppsCatalogPage = {
  items: AppCatalogItem[];
  categories: string[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export class AppsServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "AppsServiceError";
    this.status = status;
  }
}

function getApiKey() {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    throw new AppsServiceError(
      "Apps are not configured yet. Add a valid COMPOSIO_API_KEY in the project environment variables.",
      503
    );
  }
  return apiKey;
}

async function requestApi<T>(
  path: string,
  options: {
    cache?: RequestCache;
    method?: "GET" | "POST";
    body?: unknown;
  } = {}
): Promise<T> {
  const response = await fetch(`${API_ORIGIN}${path}`, {
    ...(options.cache
      ? { cache: options.cache }
      : options.method === "GET" || !options.method
        ? { next: { revalidate: 900 } }
        : { cache: "no-store" as const }),
    headers: {
      "content-type": "application/json",
      "x-api-key": getApiKey(),
    },
    ...(options.method ? { method: options.method } : {}),
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new AppsServiceError(
        "The Apps service could not authenticate. Check that COMPOSIO_API_KEY is a valid project environment variable.",
        503
      );
    }
    throw new AppsServiceError(
      "The Apps service is temporarily unavailable. Please try again.",
      response.status >= 500 ? 503 : response.status
    );
  }

  return (await response.json()) as T;
}

function asRecord(value: unknown): ApiRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as ApiRecord)
    : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function toolkitCategories(toolkit: ToolkitRecord): string[] {
  const meta = asRecord(toolkit.meta);
  const raw = toolkit.categories ?? toolkit.category ?? meta.categories;
  const values = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return values
    .map((value) =>
      typeof value === "string"
        ? value
        : (asString(asRecord(value).name) ?? asString(asRecord(value).slug))
    )
    .filter((value): value is string => Boolean(value));
}

function toolkitLogo(toolkit: ToolkitRecord): string | null {
  const meta = asRecord(toolkit.meta);
  const candidate =
    asString(toolkit.logo) ??
    asString(toolkit.logo_url) ??
    asString(meta.logo) ??
    asString(meta.logo_url);
  if (!candidate) {
    return null;
  }
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function connectedAccountToolkit(
  account: ConnectedAccountRecord
): string | null {
  return (
    asString(account.toolkit?.slug) ??
    asString(account.toolkit_slug) ??
    asString(account.app_slug)
  );
}

async function getAllToolkits(): Promise<ToolkitRecord[]> {
  const toolkits: ToolkitRecord[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < 100; page += 1) {
    const params = new URLSearchParams({ limit: String(CATALOG_LIMIT) });
    if (cursor) {
      params.set("cursor", cursor);
    }
    // biome-ignore lint/performance/noAwaitInLoops: The next catalog cursor depends on the current response.
    const result = await requestApi<{
      items?: ToolkitRecord[];
      next_cursor?: string | null;
    }>(`/toolkits?${params.toString()}`);
    toolkits.push(...(result.items ?? []));
    cursor = result.next_cursor ?? undefined;
    if (!cursor) {
      return toolkits;
    }
  }

  throw new AppsServiceError(
    "The Apps catalog exceeded its supported page limit. Please contact support.",
    503
  );
}

async function getToolkitDetails(slug: string): Promise<ApiRecord | null> {
  try {
    const result = await requestApi<ApiRecord>(
      `/toolkits/${encodeURIComponent(slug)}`
    );
    return asRecord(result.item ?? result.data ?? result);
  } catch {
    return null;
  }
}

async function getConnectedAccounts(userId: string) {
  const accounts: ConnectedAccountRecord[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < 20; page += 1) {
    const params = new URLSearchParams({ limit: "100" });
    params.append("user_ids[]", userId);
    if (cursor) {
      params.set("cursor", cursor);
    }
    // biome-ignore lint/performance/noAwaitInLoops: The next account cursor depends on the current response.
    const result = await requestApi<{
      items?: ConnectedAccountRecord[];
      next_cursor?: string | null;
    }>(`/connected_accounts?${params.toString()}`, { cache: "no-store" });
    accounts.push(...(result.items ?? []));
    cursor = result.next_cursor ?? undefined;
    if (!cursor) {
      return accounts;
    }
  }

  return accounts;
}

export async function getAppsCatalogPage({
  category,
  page,
  search,
  userId,
}: {
  category?: string;
  page: number;
  search: string;
  userId: string;
}): Promise<AppsCatalogPage> {
  const [catalog, connectedAccounts] = await Promise.all([
    getAllToolkits(),
    getConnectedAccounts(userId),
  ]);

  const activeConnections = new Map<string, number>();
  for (const account of connectedAccounts) {
    if (account.status !== "ACTIVE") {
      continue;
    }
    const slug = connectedAccountToolkit(account);
    if (slug) {
      activeConnections.set(slug, (activeConnections.get(slug) ?? 0) + 1);
    }
  }

  const categories = Array.from(
    new Set(catalog.flatMap((toolkit) => toolkitCategories(toolkit)))
  ).sort((a, b) => a.localeCompare(b));

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const matching = catalog.filter((toolkit) => {
    const matchesCategory =
      !category || toolkitCategories(toolkit).includes(category);
    const description =
      asString(toolkit.description) ??
      asString(asRecord(toolkit.meta).description) ??
      "";
    const matchesSearch =
      !normalizedSearch ||
      `${toolkit.name} ${toolkit.slug} ${description}`
        .toLocaleLowerCase()
        .includes(normalizedSearch);
    return matchesCategory && matchesSearch;
  });

  const totalPages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageItems = matching.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );
  const detailedItems = await Promise.all(
    pageItems.map(async (toolkit): Promise<AppCatalogItem> => {
      const details = await getToolkitDetails(toolkit.slug);
      const configsValue =
        details?.auth_config_details ?? details?.authConfigDetails ?? [];
      const managedAuthValue =
        details?.composio_managed_auth ?? toolkit.composio_managed_auth ?? [];
      const managedSchemesValue =
        details?.composio_managed_auth_schemes ??
        details?.composioManagedAuthSchemes ??
        toolkit.composio_managed_auth_schemes ??
        [];
      const meta = asRecord(toolkit.meta ?? details?.meta);
      const toolCountValue = meta.tools_count ?? meta.toolsCount;
      const toolCount =
        typeof toolCountValue === "number" && Number.isFinite(toolCountValue)
          ? toolCountValue
          : null;
      const authConfigs = Array.isArray(configsValue)
        ? (configsValue as AuthConfigDetailsRecord[])
        : [];
      const managedAuth = Array.isArray(managedAuthValue)
        ? (managedAuthValue as ManagedAuthRecord[])
        : [];
      const managedSchemes = Array.isArray(managedSchemesValue)
        ? managedSchemesValue.filter(
            (scheme): scheme is string => typeof scheme === "string"
          )
        : [];
      const requiresConnection = authConfigs.some(
        (config) => config.mode !== "NO_AUTH"
      );
      const canUseManagedAuth =
        managedAuth.some((config) => Boolean(config.managed_app_id)) ||
        authConfigs.some((config) =>
          managedSchemes.includes(config.mode ?? "")
        );
      return {
        canConnect: canUseManagedAuth,
        category: toolkitCategories(toolkit)[0] ?? "Other",
        connectedAccountCount: activeConnections.get(toolkit.slug) ?? 0,
        description:
          asString(toolkit.description) ??
          asString(meta.description) ??
          asString(details?.description) ??
          asString(asRecord(details?.meta).description) ??
          "",
        logoUrl: toolkitLogo(toolkit),
        name: toolkit.name,
        requiresConnection: details ? requiresConnection : null,
        slug: toolkit.slug,
        toolCount,
      };
    })
  );

  return {
    categories,
    items: detailedItems,
    page: safePage,
    pageSize: PAGE_SIZE,
    total: matching.length,
    totalPages,
  };
}

export async function createManagedConnectionLink({
  callbackUrl,
  slug,
  userId,
}: {
  callbackUrl: string;
  slug: string;
  userId: string;
}) {
  const details = await getToolkitDetails(slug);
  if (!details) {
    throw new AppsServiceError(
      "This app could not be found in the catalog.",
      404
    );
  }

  const configValue =
    details.auth_config_details ?? details.authConfigDetails ?? [];
  const managedAuthValue = details.composio_managed_auth ?? [];
  const managedSchemesValue =
    details.composio_managed_auth_schemes ??
    details.composioManagedAuthSchemes ??
    [];
  const authConfigs = Array.isArray(configValue)
    ? (configValue as AuthConfigDetailsRecord[])
    : [];
  const managedAuth = Array.isArray(managedAuthValue)
    ? (managedAuthValue as ManagedAuthRecord[])
    : [];
  const managedSchemes = Array.isArray(managedSchemesValue)
    ? managedSchemesValue.filter(
        (scheme): scheme is string => typeof scheme === "string"
      )
    : [];

  if (!authConfigs.some((config) => config.mode !== "NO_AUTH")) {
    throw new AppsServiceError(
      "This app does not need an account connection.",
      409
    );
  }
  if (
    !managedAuth.some((config) => Boolean(config.managed_app_id)) &&
    !authConfigs.some((config) => managedSchemes.includes(config.mode ?? ""))
  ) {
    throw new AppsServiceError(
      "This app requires a connection method that is not available for managed setup.",
      409
    );
  }

  const composio = new Composio({ apiKey: getApiKey() });
  const session = await composio.create(userId);
  const { redirectUrl } = await session.authorize(slug, { callbackUrl });
  if (!redirectUrl) {
    throw new AppsServiceError(
      "The app did not return a secure connection link. Please try again.",
      502
    );
  }

  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(redirectUrl);
  } catch {
    parsedUrl = null;
  }
  if (!parsedUrl) {
    throw new AppsServiceError(
      "The app returned an invalid connection link.",
      502
    );
  }
  if (
    parsedUrl.protocol !== "https:" ||
    !["composio.dev", "composio.com"].some(
      (domain) =>
        parsedUrl.hostname === domain ||
        parsedUrl.hostname.endsWith(`.${domain}`)
    )
  ) {
    throw new AppsServiceError(
      "The app returned an untrusted connection link.",
      502
    );
  }

  return { redirectUrl: parsedUrl.toString() };
}
