import "server-only";

import { AuthScheme, Composio } from "@composio/core";

const API_ORIGIN = "https://backend.composio.dev/api/v3.1";
const CATALOG_LIMIT = 100;
const PAGE_SIZE = 25;
const API_KEY_CONNECT_TIMEOUT_MS = 20_000;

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

// How a user connects an app. "oauth" opens Composio's hosted sign-in,
// "api_key" asks the user for a key, "none" needs no account at all.
export type ConnectionMethod = "oauth" | "api_key" | "none" | "unsupported";

export type AppSort = "name" | "connected";

export type AppCatalogItem = {
  slug: string;
  name: string;
  description: string;
  category: string;
  logoUrl: string | null;
  toolCount: number | null;
  requiresConnection: boolean | null;
  connectionMethod: ConnectionMethod;
  canConnect: boolean;
  connectedAccountCount: number;
};

export type AppsCatalogPage = {
  items: AppCatalogItem[];
  categories: string[];
  categoryCounts: Record<string, number>;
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

function asList<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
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

// Reads how an app signs users in from its toolkit details. Managed OAuth is
// preferred; an app that only takes a key is "api_key".
function readAppAuth(details: ApiRecord, toolkit: ApiRecord = {}) {
  const authConfigs = asList<AuthConfigDetailsRecord>(
    details.auth_config_details ?? details.authConfigDetails
  );
  const managedAuth = asList<ManagedAuthRecord>(
    details.composio_managed_auth ?? toolkit.composio_managed_auth
  );
  const managedSchemes = asList<unknown>(
    details.composio_managed_auth_schemes ??
      details.composioManagedAuthSchemes ??
      toolkit.composio_managed_auth_schemes
  ).filter((scheme): scheme is string => typeof scheme === "string");

  const requiresConnection = authConfigs.some(
    (config) => config.mode !== "NO_AUTH"
  );
  const managed =
    managedAuth.some((config) => Boolean(config.managed_app_id)) ||
    authConfigs.some((config) => managedSchemes.includes(config.mode ?? ""));
  const supportsApiKey = authConfigs.some(
    (config) => (config.mode ?? "").toUpperCase() === "API_KEY"
  );

  let method: ConnectionMethod = "unsupported";
  if (!requiresConnection) {
    method = "none";
  } else if (managed) {
    method = "oauth";
  } else if (supportsApiKey) {
    method = "api_key";
  }

  return { method, requiresConnection, supportsApiKey };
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
  connectedOnly,
  page,
  search,
  sort,
  userId,
}: {
  category?: string;
  connectedOnly: boolean;
  page: number;
  search: string;
  sort: AppSort;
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

  const categoryCounts: Record<string, number> = {};
  for (const toolkit of catalog) {
    for (const name of new Set(toolkitCategories(toolkit))) {
      categoryCounts[name] = (categoryCounts[name] ?? 0) + 1;
    }
  }
  const categories = Object.keys(categoryCounts).sort((a, b) =>
    a.localeCompare(b)
  );

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const matching = catalog
    .filter((toolkit) => {
      const matchesCategory =
        !category || toolkitCategories(toolkit).includes(category);
      const matchesConnected =
        !connectedOnly || activeConnections.has(toolkit.slug);
      const description =
        asString(toolkit.description) ??
        asString(asRecord(toolkit.meta).description) ??
        "";
      const matchesSearch =
        !normalizedSearch ||
        `${toolkit.name} ${toolkit.slug} ${description}`
          .toLocaleLowerCase()
          .includes(normalizedSearch);
      return matchesCategory && matchesConnected && matchesSearch;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  if (sort === "connected") {
    // Array.prototype.sort is stable, so names stay alphabetical within groups.
    matching.sort(
      (a, b) =>
        Number(activeConnections.has(b.slug)) -
        Number(activeConnections.has(a.slug))
    );
  }

  const totalPages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageItems = matching.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );
  const detailedItems = await Promise.all(
    pageItems.map(async (toolkit): Promise<AppCatalogItem> => {
      const details = await getToolkitDetails(toolkit.slug);
      const auth = details ? readAppAuth(details, toolkit) : null;
      const meta = asRecord(toolkit.meta ?? details?.meta);
      const toolCountValue = meta.tools_count ?? meta.toolsCount;
      const toolCount =
        typeof toolCountValue === "number" && Number.isFinite(toolCountValue)
          ? toolCountValue
          : null;
      return {
        canConnect: auth?.method === "oauth" || auth?.method === "api_key",
        category: toolkitCategories(toolkit)[0] ?? "Other",
        connectedAccountCount: activeConnections.get(toolkit.slug) ?? 0,
        connectionMethod: auth?.method ?? "unsupported",
        description:
          asString(toolkit.description) ??
          asString(meta.description) ??
          asString(details?.description) ??
          asString(asRecord(details?.meta).description) ??
          "",
        logoUrl: toolkitLogo(toolkit),
        name: toolkit.name,
        requiresConnection: auth ? auth.requiresConnection : null,
        slug: toolkit.slug,
        toolCount,
      };
    })
  );

  return {
    categories,
    categoryCounts,
    items: detailedItems,
    page: safePage,
    pageSize: PAGE_SIZE,
    total: matching.length,
    totalPages,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new AppsServiceError(
            "Composio did not confirm the connection in time. Please try again.",
            504
          )
        ),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Returns the id of the API-key auth config for an app, creating one if the
// project has none yet.
async function findOrCreateApiKeyAuthConfigId(
  composio: Composio,
  slug: string
): Promise<string | null> {
  const list = (await composio.authConfigs.list({ toolkit: slug })) as unknown;
  const listed = asList<ApiRecord>(
    Array.isArray(list) ? list : asRecord(list).items
  );
  for (const config of listed) {
    const mode = (
      asString(config.authScheme) ??
      asString(config.auth_scheme) ??
      asString(config.mode) ??
      ""
    ).toUpperCase();
    const id = asString(config.id);
    if (mode === "API_KEY" && id) {
      return id;
    }
  }

  const created = await requestApi<ApiRecord>("/auth_configs", {
    body: {
      auth_config: {
        authScheme: "API_KEY",
        credentials: {},
        name: `${slug} API key`,
        type: "use_custom_auth",
      },
      toolkit: { slug },
    },
    method: "POST",
  });
  return asString(created.id) ?? asString(asRecord(created.item).id);
}

// Saves a user's API key for an app through Composio. The key is sent to
// Composio only and is never logged or returned.
async function connectWithApiKey(
  slug: string,
  userId: string,
  apiKey: string
): Promise<{ connected: true }> {
  try {
    const composio = new Composio({ apiKey: getApiKey() });
    const authConfigId = await findOrCreateApiKeyAuthConfigId(composio, slug);
    if (!authConfigId) {
      throw new AppsServiceError(
        "This app is not set up for API key connections yet.",
        409
      );
    }
    const request = await composio.connectedAccounts.initiate(
      userId,
      authConfigId,
      { config: AuthScheme.APIKey({ api_key: apiKey }) }
    );
    const account = await withTimeout(
      request.waitForConnection(),
      API_KEY_CONNECT_TIMEOUT_MS
    );
    if ((account as { status?: string }).status !== "ACTIVE") {
      throw new AppsServiceError(
        "Composio did not accept that API key. Check the key and try again.",
        400
      );
    }
    return { connected: true };
  } catch (error) {
    if (error instanceof AppsServiceError) {
      throw error;
    }
    // The original error is deliberately not attached: it may echo the key.
    // biome-ignore lint/style/useErrorCause: See the comment above.
    throw new AppsServiceError(
      "Could not save that API key. Check the key and try again.",
      400
    );
  }
}

export async function createAppConnection({
  apiKey,
  callbackUrl,
  slug,
  userId,
}: {
  apiKey?: string;
  callbackUrl: string;
  slug: string;
  userId: string;
}): Promise<{ connected: true } | { redirectUrl: string }> {
  const details = await getToolkitDetails(slug);
  if (!details) {
    throw new AppsServiceError(
      "This app could not be found in the catalog.",
      404
    );
  }

  const auth = readAppAuth(details);
  if (!auth.requiresConnection) {
    throw new AppsServiceError(
      "This app does not need an account connection.",
      409
    );
  }

  if (apiKey) {
    if (!auth.supportsApiKey) {
      throw new AppsServiceError("This app does not accept an API key.", 409);
    }
    return connectWithApiKey(slug, userId, apiKey);
  }

  if (auth.method === "api_key") {
    throw new AppsServiceError("Enter the API key for this app.", 400);
  }
  if (auth.method !== "oauth") {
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
