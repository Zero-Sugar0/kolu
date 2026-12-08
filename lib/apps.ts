import "server-only";

import { Composio } from "@composio/core";

const API_ORIGIN = "https://backend.composio.dev/api/v3.1";
const CATALOG_LIMIT = 100;
const SESSION_TOOLKIT_LIMIT = 50;
const PAGE_SIZE = 25;

type ApiRecord = Record<string, unknown>;

type ToolkitRecord = ApiRecord & {
  slug: string;
  name: string;
};

type AuthConfigDetailsRecord = ApiRecord & {
  mode?: string;
};

export type AppSort = "default" | "connected";

export type AppCatalogItem = {
  slug: string;
  name: string;
  description: string;
  category: string;
  logoUrl: string | null;
  toolCount: number | null;
  // False for apps that work without an account (no sign-in).
  requiresConnection: boolean | null;
  // True when this user has an active connected account for the app.
  connected: boolean;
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

// Whether the app needs an account. Apps with only NO_AUTH configs do not.
function readRequiresConnection(details: ApiRecord): boolean {
  const authConfigs = asList<AuthConfigDetailsRecord>(
    details.auth_config_details ?? details.authConfigDetails
  );
  return authConfigs.some((config) => config.mode !== "NO_AUTH");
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

// Creates a Composio tool-router session for the user. Sessions scope the
// user's connected accounts, and the session's toolkit list shows their status.
async function createUserSession(userId: string): Promise<string> {
  const session = await requestApi<ApiRecord>("/tool_router/session", {
    body: { user_id: userId },
    method: "POST",
  });
  const sessionId = asString(session.session_id);
  if (!sessionId) {
    throw new AppsServiceError(
      "The Apps service did not start a session. Please try again.",
      502
    );
  }
  return sessionId;
}

// Slugs of the toolkits this user has a live connection to, read from the
// session so the Apps page matches what the agent can use.
export async function getConnectedToolkitSlugs(
  userId: string
): Promise<Set<string>> {
  const sessionId = await createUserSession(userId);
  const slugs = new Set<string>();
  let cursor: string | undefined;

  for (let page = 0; page < 100; page += 1) {
    const params = new URLSearchParams({
      is_connected: "true",
      limit: String(SESSION_TOOLKIT_LIMIT),
    });
    if (cursor) {
      params.set("cursor", cursor);
    }
    // biome-ignore lint/performance/noAwaitInLoops: The next cursor depends on the current response.
    const result = await requestApi<{
      items?: ApiRecord[];
      next_cursor?: string | null;
    }>(
      `/tool_router/session/${encodeURIComponent(sessionId)}/toolkits?${params.toString()}`,
      { cache: "no-store" }
    );
    for (const item of asList<ApiRecord>(result.items)) {
      const slug = asString(item.slug);
      if (slug) {
        slugs.add(slug);
      }
    }
    cursor = result.next_cursor ?? undefined;
    if (!cursor) {
      return slugs;
    }
  }

  return slugs;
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
  const [catalog, connectedSlugs] = await Promise.all([
    getAllToolkits(),
    getConnectedToolkitSlugs(userId),
  ]);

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
  const matching = catalog.filter((toolkit) => {
    const matchesCategory =
      !category || toolkitCategories(toolkit).includes(category);
    const matchesConnected = !connectedOnly || connectedSlugs.has(toolkit.slug);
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
  });

  if (sort === "connected") {
    // Array.prototype.sort is stable, so catalog order is kept within each group.
    matching.sort(
      (a, b) =>
        Number(connectedSlugs.has(b.slug)) - Number(connectedSlugs.has(a.slug))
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
      const meta = asRecord(toolkit.meta ?? details?.meta);
      const toolCountValue = meta.tools_count ?? meta.toolsCount;
      const toolCount =
        typeof toolCountValue === "number" && Number.isFinite(toolCountValue)
          ? toolCountValue
          : null;
      const requiresConnection = details
        ? readRequiresConnection(details)
        : null;
      return {
        category: toolkitCategories(toolkit)[0] ?? "Other",
        connected: connectedSlugs.has(toolkit.slug),
        description:
          asString(toolkit.description) ??
          asString(meta.description) ??
          asString(details?.description) ??
          asString(asRecord(details?.meta).description) ??
          "",
        logoUrl: toolkitLogo(toolkit),
        name: toolkit.name,
        requiresConnection,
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

// Starts the hosted connect flow for an app. The user signs in or enters
// credentials on Composio's page and is sent back to callbackUrl.
export async function createAppConnection({
  callbackUrl,
  slug,
  userId,
}: {
  callbackUrl: string;
  slug: string;
  userId: string;
}): Promise<{ redirectUrl: string }> {
  const details = await getToolkitDetails(slug);
  if (!details) {
    throw new AppsServiceError(
      "This app could not be found in the catalog.",
      404
    );
  }
  if (!readRequiresConnection(details)) {
    throw new AppsServiceError(
      "This app does not need an account connection.",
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

// Logos for the setup dialog. Composio returns each toolkit's logo; results are
// kept for an hour so opening setup does not call the catalog every time.
const LOGO_TTL_MS = 60 * 60 * 1000;
const logoCache = new Map<string, { at: number; logo: string | null }>();

export async function getToolkitLogos(
  slugs: string[]
): Promise<Record<string, string>> {
  const now = Date.now();
  const entries = await Promise.all(
    slugs.map(async (slug) => {
      const cached = logoCache.get(slug);
      if (cached && now - cached.at < LOGO_TTL_MS) {
        return [slug, cached.logo] as const;
      }
      const details = await getToolkitDetails(slug);
      const logo = details ? toolkitLogo(details as ToolkitRecord) : null;
      logoCache.set(slug, { at: now, logo });
      return [slug, logo] as const;
    })
  );
  return Object.fromEntries(
    entries.filter((entry): entry is readonly [string, string] => !!entry[1])
  );
}
