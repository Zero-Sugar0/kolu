import "server-only";

export type RecallRegion =
  | "us-west-2"
  | "us-east-1"
  | "eu-central-1"
  | "ap-northeast-1";

const RECALL_REGIONS: readonly RecallRegion[] = [
  "us-west-2",
  "us-east-1",
  "eu-central-1",
  "ap-northeast-1",
];

export function getRecallRegion(): RecallRegion {
  const region = (process.env.RECALL_REGION ?? "us-west-2").toLowerCase();
  if (!RECALL_REGIONS.includes(region as RecallRegion)) {
    throw new Error(
      `Invalid RECALL_REGION '${region}'. Supported values: ${RECALL_REGIONS.join(", ")}.`
    );
  }
  return region as RecallRegion;
}

export function getRecallApiKey(): string {
  const key = process.env.RECALL_API_KEY;
  if (!key) {
    throw new Error("RECALL_API_KEY environment variable is missing.");
  }
  return key;
}

export function getPublicApiBaseUrl(): string {
  const value = process.env.PUBLIC_API_BASE_URL?.replace(/\/$/, "");
  if (!value) {
    throw new Error("PUBLIC_API_BASE_URL is required for Recall callbacks.");
  }
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.hostname === "localhost" ||
    url.hostname.endsWith(".localhost")
  ) {
    throw new Error(
      "PUBLIC_API_BASE_URL must be a publicly reachable HTTPS URL."
    );
  }
  return url.origin;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(response: Response): number | null {
  if (response.status === 429) {
    const retryAfter = Number.parseInt(
      response.headers.get("Retry-After") ?? "",
      10
    );
    return Number.isFinite(retryAfter) ? retryAfter * 1000 : 5000;
  }
  if (response.status === 503) {
    return 10_000;
  }
  if (response.status === 507) {
    return 30_000;
  }
  return null;
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  attempt = 1
): Promise<Response> {
  const response = await fetch(url, options);
  const delay = retryDelay(response);
  if (delay === null || attempt >= 6) {
    return response;
  }
  await sleep(delay + Math.ceil(Math.random() * 5) * 1000);
  return fetchWithRetry(url, options, attempt + 1);
}

async function recallRequest<T>(
  version: "v1" | "v2",
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const response = await fetchWithRetry(
    `https://${getRecallRegion()}.recall.ai/api/${version}${suffix}`,
    {
      ...init,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: getRecallApiKey(),
        "Content-Type": "application/json",
        ...init.headers,
      },
    }
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Recall.ai ${response.status}: ${detail.slice(0, 500) || response.statusText}`
    );
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

export function recall<T>(path: string, init: RequestInit = {}): Promise<T> {
  return recallRequest<T>("v1", path, init);
}

export function recallV2<T>(path: string, init: RequestInit = {}): Promise<T> {
  return recallRequest<T>("v2", path, init);
}

export async function recallV2Url<T>(url: string): Promise<T> {
  const response = await fetchWithRetry(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
      Authorization: getRecallApiKey(),
    },
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Recall.ai ${response.status}: ${detail.slice(0, 500) || response.statusText}`
    );
  }
  return response.json() as Promise<T>;
}
