// Reach talks to the data catalog over HTTP. The key stays on the server.
// Tools are added beside Forge. They do not replace it.

const DEFAULT_BASE_URL = "https://api.monid.ai";
const REQUEST_TIMEOUT_MS = 55_000;

export type ReachConfig = {
  baseUrl: string;
  token: string;
};

export type ReachReply = {
  body: unknown;
  ok: boolean;
  status: number;
};

export function reachEnabled(): boolean {
  return Boolean(process.env.REACH_API_KEY?.trim());
}

export function reachConfig(): ReachConfig {
  const token = process.env.REACH_API_KEY?.trim();
  if (!token) {
    throw new Error("REACH_API_KEY is not set");
  }
  return {
    baseUrl: (process.env.REACH_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(
      /\/$/,
      ""
    ),
    token,
  };
}

const PROVIDER = /^[a-z0-9][a-z0-9._-]{0,80}$/i;

export function checkProvider(value: string): string {
  const provider = value.trim();
  if (!PROVIDER.test(provider)) {
    throw new Error(`"${value}" is not a catalog provider.`);
  }
  return provider;
}

export function checkEndpoint(value: string): string {
  const endpoint = value.trim();
  if (
    !endpoint.startsWith("/") ||
    endpoint.length > 300 ||
    endpoint.includes("..") ||
    endpoint.includes("?") ||
    /\s/.test(endpoint)
  ) {
    throw new Error(`"${value}" is not a catalog endpoint path.`);
  }
  return endpoint;
}

export function checkRunId(value: string): string {
  const runId = value.trim();
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(runId)) {
    throw new Error(`"${value}" is not a run id.`);
  }
  return runId;
}

export function unitPriceUsd(body: unknown): number | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const { price } = body as { price?: { amount?: { value?: unknown } } };
  const value = price?.amount?.value;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

// Settled provider cost when the catalog reports it, otherwise the listed unit price.
export function providerCostFromRun(body: unknown): number | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const { billing } = body as {
    billing?: { reportedCost?: { unit?: unknown; value?: unknown } };
  };
  const reported = billing?.reportedCost;
  if (
    reported?.unit === "MICRO_DOLLAR" &&
    typeof reported.value === "number" &&
    Number.isFinite(reported.value)
  ) {
    return reported.value / 1_000_000;
  }
  return unitPriceUsd(body);
}

export function clip(value: unknown, maxChars = 12_000): unknown {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (text === undefined || text.length <= maxChars) {
    return value;
  }
  return {
    note: "The answer was cut to fit. Ask for a narrower query.",
    preview: text.slice(0, maxChars),
    totalChars: text.length,
    truncated: true,
  };
}

async function send(
  method: "GET" | "POST",
  path: string,
  body?: unknown
): Promise<ReachReply> {
  const config = reachConfig();
  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${config.token}`,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${config.baseUrl}${path}`, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers,
    method,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await response.text();
  let parsed: unknown = text;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  return { body: parsed, ok: response.ok, status: response.status };
}

export function discover(input: {
  limit?: number;
  minScore?: number;
  query: string;
}): Promise<ReachReply> {
  return send("POST", "/v1/discover", {
    limit: input.limit,
    minScore: input.minScore,
    query: input.query,
  });
}

export function inspect(input: {
  endpoint: string;
  provider: string;
}): Promise<ReachReply> {
  return send("POST", "/v1/inspect", {
    endpoint: checkEndpoint(input.endpoint),
    provider: checkProvider(input.provider),
  });
}

export function run(input: {
  endpoint: string;
  input?: Record<string, unknown>;
  provider: string;
}): Promise<ReachReply> {
  return send("POST", "/v1/run", {
    endpoint: checkEndpoint(input.endpoint),
    input: input.input ?? {},
    provider: checkProvider(input.provider),
  });
}

export function getRun(runId: string): Promise<ReachReply> {
  return send("GET", `/v1/runs/${encodeURIComponent(checkRunId(runId))}`);
}

export function balance(): Promise<ReachReply> {
  return send("GET", "/v1/wallet/balance");
}
