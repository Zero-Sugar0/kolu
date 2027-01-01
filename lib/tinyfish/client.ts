import "server-only";

// TinyFish: web search (TinySearch) and page reading (TinyFetch), called directly over
// their documented HTTP APIs with the X-API-Key header. The key is read from the
// TINYFISH_API_KEY environment variable and never leaves the server.

const SEARCH_URL = "https://api.search.tinyfish.ai/";
const FETCH_URL = "https://api.fetch.tinyfish.ai/";
const SEARCH_TIMEOUT_MS = 30_000;
const FETCH_TIMEOUT_MS = 120_000;
const MAX_FETCH_URLS = 10;

type FetchLike = typeof fetch;

export class TinyFishError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(`TinyFish ${status}: ${code}`);
    this.status = status;
    this.code = code;
  }
}

export function tinyfishEnabled(): boolean {
  return Boolean(process.env.TINYFISH_API_KEY);
}

function apiKey(): string {
  const key = process.env.TINYFISH_API_KEY;
  if (!key) {
    throw new TinyFishError(401, "not_configured");
  }
  return key;
}

// True for a public http or https address. Rejects credentials in the URL, localhost,
// and private or link-local IP addresses, so the agent is only sent to public pages.
export function isPublicHttpUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return false;
  }
  if (url.username || url.password) {
    return false;
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "metadata.google.internal" ||
    host.endsWith(".internal")
  ) {
    return false;
  }
  // Decimal or hex IPv4 forms such as 2130706433 or 0x7f000001.
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return false;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return false;
    }
  }
  if (
    host.includes(":") &&
    (host === "::1" ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80") ||
      host.startsWith("::ffff:"))
  ) {
    return false;
  }
  return true;
}

export type SearchParams = {
  domainType?: "web" | "news";
  excludeDomains?: string[];
  includeDomains?: string[];
  page?: number;
  purpose?: string;
  query: string;
  recencyMinutes?: number;
};

export type SearchResult = {
  date: string | null;
  position: number;
  publisher: string | null;
  siteName: string | null;
  snippet: string;
  title: string;
  url: string;
};

export async function searchWeb(
  params: SearchParams,
  options: { fetch?: FetchLike } = {}
): Promise<{ results: SearchResult[]; total: number }> {
  const url = new URL(SEARCH_URL);
  url.searchParams.set("query", params.query);
  if (params.purpose) {
    url.searchParams.set("purpose", params.purpose);
  }
  if (params.domainType) {
    url.searchParams.set("domain_type", params.domainType);
  }
  if (params.includeDomains?.length) {
    url.searchParams.set("include_domains", params.includeDomains.join(","));
  }
  if (params.excludeDomains?.length) {
    url.searchParams.set("exclude_domains", params.excludeDomains.join(","));
  }
  if (params.recencyMinutes) {
    url.searchParams.set("recency_minutes", String(params.recencyMinutes));
  }
  if (params.page) {
    url.searchParams.set("page", String(params.page));
  }

  const response = await (options.fetch ?? fetch)(url, {
    headers: { "X-API-Key": apiKey() },
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => null)) as {
    results?: unknown[];
    total_results?: number;
    error?: { code?: string };
  } | null;
  if (!response.ok) {
    throw new TinyFishError(
      response.status,
      body?.error?.code ?? "search_failed"
    );
  }
  const results = (body?.results ?? []).flatMap((item): SearchResult[] => {
    const r = item as Record<string, unknown>;
    if (typeof r.url !== "string" || typeof r.title !== "string") {
      return [];
    }
    return [
      {
        date: typeof r.date === "string" ? r.date : null,
        position: typeof r.position === "number" ? r.position : 0,
        publisher: typeof r.publisher === "string" ? r.publisher : null,
        siteName: typeof r.site_name === "string" ? r.site_name : null,
        snippet: typeof r.snippet === "string" ? r.snippet : "",
        title: r.title,
        url: r.url,
      },
    ];
  });
  return { results, total: body?.total_results ?? results.length };
}

export type FetchedPage = {
  description: string | null;
  finalUrl: string;
  publishedDate: string | null;
  text: string;
  title: string | null;
  url: string;
};

export type FetchFailure = {
  error: string;
  status: number | null;
  url: string;
};

export async function fetchPages(
  params: { purpose?: string; urls: string[] },
  options: { fetch?: FetchLike } = {}
): Promise<{ errors: FetchFailure[]; pages: FetchedPage[] }> {
  if (params.urls.length === 0 || params.urls.length > MAX_FETCH_URLS) {
    throw new TinyFishError(400, "invalid_url_count");
  }
  const response = await (options.fetch ?? fetch)(FETCH_URL, {
    body: JSON.stringify({
      format: "markdown",
      purpose: params.purpose,
      urls: params.urls,
    }),
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": apiKey(),
    },
    method: "POST",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => null)) as {
    results?: unknown[];
    errors?: unknown[];
    error?: { code?: string };
  } | null;
  if (!response.ok) {
    throw new TinyFishError(
      response.status,
      body?.error?.code ?? "fetch_failed"
    );
  }
  const pages = (body?.results ?? []).flatMap((item): FetchedPage[] => {
    const r = item as Record<string, unknown>;
    if (typeof r.url !== "string") {
      return [];
    }
    return [
      {
        description: typeof r.description === "string" ? r.description : null,
        finalUrl: typeof r.final_url === "string" ? r.final_url : r.url,
        publishedDate:
          typeof r.published_date === "string" ? r.published_date : null,
        text: typeof r.text === "string" ? r.text : "",
        title: typeof r.title === "string" ? r.title : null,
        url: r.url,
      },
    ];
  });
  const errors = (body?.errors ?? []).flatMap((item): FetchFailure[] => {
    const e = item as Record<string, unknown>;
    if (typeof e.url !== "string") {
      return [];
    }
    return [
      {
        error: typeof e.error === "string" ? e.error : "unknown",
        status: typeof e.status === "number" ? e.status : null,
        url: e.url,
      },
    ];
  });
  return { errors, pages };
}
