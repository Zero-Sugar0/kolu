// Reach talks to the data catalog over HTTP. The key stays on the server.
// Tools are added beside Forge. They do not replace it.

const DEFAULT_BASE_URL = "https://api.monid.ai";
const REQUEST_TIMEOUT_MS = 55_000;
const RETRY_STATUSES = new Set([429, 502, 503, 504]);
const MAX_READ_ATTEMPTS = 3;

export type ReachConfig = {
  baseUrl: string;
  token: string;
};

export type ReachReply = {
  body: unknown;
  ok: boolean;
  requestId?: string;
  retryAfterSeconds?: number;
  status: number;
};

export type DiscoverInput = {
  category?: string;
  excludeTags?: string[];
  flatten?: boolean;
  includeUnavailable?: boolean;
  limit?: number;
  minScore?: number;
  query: string;
  readonly?: boolean;
  tags?: string[];
};

export type RunInput = {
  body?: Record<string, unknown>;
  endpoint: string;
  idempotencyKey?: string;
  input?: Record<string, unknown>;
  maxCostUsd?: number;
  pathParams?: Record<string, unknown>;
  provider: string;
  queryParams?: Record<string, unknown>;
  tag?: string;
};

export type GetRunInput = {
  output?: "inline" | "link" | "omit" | "slice";
  outputMaxBytes?: number;
  outputOffset?: number;
  runId: string;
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
const CATEGORY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TAGS = new Set(["free", "promotion", "no-markup"]);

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

export function checkCategory(value: string): string {
  const category = value.trim();
  if (!CATEGORY.test(category) || category.length > 60) {
    throw new Error(`"${value}" is not a catalog category.`);
  }
  return category;
}

export function checkTags(values: string[] | undefined): string[] | undefined {
  if (!values?.length) {
    return;
  }
  const tags = values.map((value) => value.trim()).filter(Boolean);
  for (const tag of tags) {
    if (!TAGS.has(tag)) {
      throw new Error(`"${tag}" is not a catalog tag.`);
    }
  }
  return tags.length > 0 ? tags : undefined;
}

function money(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function priceAmount(price: unknown): number | null {
  if (!price || typeof price !== "object") {
    return null;
  }
  const record = price as {
    amount?: { value?: unknown };
    flatFee?: { value?: unknown };
  };
  const amount = money(record.amount?.value);
  const flat = money(record.flatFee?.value);
  if (amount === null && flat === null) {
    return null;
  }
  return (amount ?? 0) + (flat ?? 0);
}

export function unitPriceUsd(body: unknown): number | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  return priceAmount((body as { price?: unknown }).price);
}

function reportedCostUsd(body: unknown): number | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const { billing } = body as {
    billing?: { reportedCost?: { unit?: unknown; value?: unknown } };
  };
  const reported = billing?.reportedCost;
  const value = money(reported?.value);
  if (value === null) {
    return null;
  }
  if (reported?.unit === "MICRO_DOLLAR") {
    return value / 1_000_000;
  }
  if (reported?.unit === "CENT") {
    return value / 100;
  }
  if (reported?.unit === "DOLLAR") {
    return value;
  }
  return null;
}

// Settled provider cost when the catalog reports it, otherwise the listed unit price.
export function providerCostFromRun(body: unknown): number | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const cost = money((body as { cost?: { value?: unknown } }).cost?.value);
  if (cost !== null) {
    return cost;
  }
  return reportedCostUsd(body) ?? unitPriceUsd(body);
}

export function clip(value: unknown, maxChars = 12_000): unknown {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (text === undefined || text.length <= maxChars) {
    return value;
  }
  return {
    note: "The answer was cut to fit. Ask for a narrower query, or read the next slice with reachRunStatus.",
    preview: text.slice(0, maxChars),
    totalChars: text.length,
    truncated: true,
  };
}

const COMPOSITE_KEYS = new Set(["body", "pathParams", "queryParams"]);

function asObject(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return;
  }
  return value as Record<string, unknown>;
}

function filled(
  value: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  return value && Object.keys(value).length > 0 ? value : undefined;
}

// Older callers sent a flat input object. The catalog now wants body, query
// and path split apart. A flat object is treated as the body so old calls keep
// working.
export function catalogRunInput(input: {
  body?: Record<string, unknown>;
  input?: Record<string, unknown>;
  pathParams?: Record<string, unknown>;
  queryParams?: Record<string, unknown>;
}): Record<string, unknown> | undefined {
  const raw = input.input;
  const rawKeys = raw ? Object.keys(raw) : [];
  const rawIsComposite =
    rawKeys.length > 0 && rawKeys.every((key) => COMPOSITE_KEYS.has(key));
  const body = filled(
    input.body ?? (rawIsComposite ? asObject(raw?.body) : raw)
  );
  const queryParams = filled(
    input.queryParams ??
      (rawIsComposite ? asObject(raw?.queryParams) : undefined)
  );
  const pathParams = filled(
    input.pathParams ?? (rawIsComposite ? asObject(raw?.pathParams) : undefined)
  );
  const composed: Record<string, unknown> = {};
  if (body) {
    composed.body = body;
  }
  if (queryParams) {
    composed.queryParams = queryParams;
  }
  if (pathParams) {
    composed.pathParams = pathParams;
  }
  return Object.keys(composed).length > 0 ? composed : undefined;
}

function retryAfterSeconds(headers: Headers): number | undefined {
  const raw = headers.get("retry-after");
  if (!raw) {
    return;
  }
  const seconds = Number(raw);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type SendOptions = {
  body?: unknown;
  headers?: Record<string, string>;
  idempotent?: boolean;
  query?: Record<string, string | number | undefined>;
};

function send(
  method: "GET" | "POST",
  path: string,
  options: SendOptions = {}
): Promise<ReachReply> {
  const config = reachConfig();
  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${config.token}`,
    ...options.headers,
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  const url = `${config.baseUrl}${path}${query ? `?${query}` : ""}`;
  const attempts = options.idempotent ? MAX_READ_ATTEMPTS : 1;
  return sendAttempt({
    attempt: 1,
    attempts,
    headers,
    method,
    options,
    url,
  });
}

async function sendAttempt(input: {
  attempt: number;
  attempts: number;
  headers: Record<string, string>;
  method: "GET" | "POST";
  options: SendOptions;
  url: string;
}): Promise<ReachReply> {
  try {
    const response = await fetch(input.url, {
      body:
        input.options.body === undefined
          ? undefined
          : JSON.stringify(input.options.body),
      headers: input.headers,
      method: input.method,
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
    const reply: ReachReply = {
      body: parsed,
      ok: response.ok,
      requestId: response.headers.get("x-request-id") ?? undefined,
      retryAfterSeconds: retryAfterSeconds(response.headers),
      status: response.status,
    };
    if (
      input.options.idempotent &&
      RETRY_STATUSES.has(response.status) &&
      input.attempt < input.attempts
    ) {
      const waitMs = Math.min(
        (reply.retryAfterSeconds ?? 0.25 * 2 ** (input.attempt - 1)) * 1000,
        4000
      );
      await sleep(waitMs);
      return sendAttempt({ ...input, attempt: input.attempt + 1 });
    }
    return reply;
  } catch (error) {
    if (!input.options.idempotent || input.attempt === input.attempts) {
      throw error;
    }
    await sleep(250 * 2 ** (input.attempt - 1));
    return sendAttempt({ ...input, attempt: input.attempt + 1 });
  }
}

function discoverBody(input: DiscoverInput, modern: boolean) {
  const body: Record<string, unknown> = modern
    ? { q: input.query }
    : { query: input.query };
  if (input.limit !== undefined) {
    body.limit = input.limit;
  }
  if (input.minScore !== undefined) {
    body.minScore = input.minScore;
  }
  if (input.category) {
    body.category = checkCategory(input.category);
  }
  if (input.readonly !== undefined) {
    body.readonly = input.readonly;
  }
  if (input.includeUnavailable) {
    body.includeUnavailable = true;
  }
  if (input.flatten) {
    body.flatten = true;
  }
  const tags = checkTags(input.tags);
  const excludeTags = checkTags(input.excludeTags);
  if (tags) {
    body.tags = tags;
  }
  if (excludeTags) {
    body.excludeTags = excludeTags;
  }
  return body;
}

// Keep `results` and `count` on the reply so older readers of discover still
// find the cards after the catalog switched to `items` and `total`.
export function normalizeDiscoverBody(body: unknown): unknown {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return body;
  }
  const record = body as Record<string, unknown>;
  if (Array.isArray(record.items) && !Array.isArray(record.results)) {
    return {
      ...record,
      count:
        typeof record.total === "number" ? record.total : record.items.length,
      results: record.items,
    };
  }
  return body;
}

export async function discover(input: DiscoverInput): Promise<ReachReply> {
  const modern = await send("POST", "/v1/discover/endpoints", {
    body: discoverBody(input, true),
    idempotent: true,
  });
  if (modern.status !== 404) {
    return { ...modern, body: normalizeDiscoverBody(modern.body) };
  }
  const legacy = await send("POST", "/v1/discover", {
    body: discoverBody(input, false),
    idempotent: true,
  });
  return { ...legacy, body: normalizeDiscoverBody(legacy.body) };
}

export function inspect(input: {
  endpoint: string;
  provider: string;
}): Promise<ReachReply> {
  return send("POST", "/v1/inspect", {
    body: {
      endpoint: checkEndpoint(input.endpoint),
      provider: checkProvider(input.provider),
    },
    idempotent: true,
  });
}

export function run(input: RunInput): Promise<ReachReply> {
  const body: Record<string, unknown> = {
    endpoint: checkEndpoint(input.endpoint),
    provider: checkProvider(input.provider),
  };
  const composed = catalogRunInput(input);
  if (composed) {
    body.input = composed;
  }
  if (input.maxCostUsd !== undefined) {
    body.maxCost = Math.round(input.maxCostUsd * 1_000_000) / 1_000_000;
  }
  if (input.tag) {
    body.tag = input.tag;
  }
  return send("POST", "/v1/run", {
    body,
    headers: input.idempotencyKey
      ? { "Idempotency-Key": input.idempotencyKey }
      : undefined,
    idempotent: Boolean(input.idempotencyKey),
  });
}

export function getRun(
  runId: string,
  options: Omit<GetRunInput, "runId"> = {}
): Promise<ReachReply> {
  return send("GET", `/v1/runs/${encodeURIComponent(checkRunId(runId))}`, {
    idempotent: true,
    query: {
      output: options.output,
      outputMaxBytes: options.outputMaxBytes,
      outputOffset: options.outputOffset,
    },
  });
}

export function listRuns(
  input: { cursor?: string; limit?: number; status?: string; tag?: string } = {}
): Promise<ReachReply> {
  return send("GET", "/v1/runs", {
    idempotent: true,
    query: {
      cursor: input.cursor,
      limit: input.limit,
      status: input.status,
      tag: input.tag,
    },
  });
}

export function stopRun(runId: string): Promise<ReachReply> {
  return send(
    "POST",
    `/v1/runs/${encodeURIComponent(checkRunId(runId))}/stop`,
    {
      idempotent: true,
    }
  );
}

export function balance(): Promise<ReachReply> {
  return send("GET", "/v1/wallet/balance", { idempotent: true });
}

const PENDING_POLL_MS = [1000, 2000, 3000, 4000, 5000];

export function waitForRun(
  runId: string,
  budgetMs = 20_000
): Promise<ReachReply> {
  return pollRun(runId, Date.now(), budgetMs, 0);
}

async function pollRun(
  runId: string,
  started: number,
  budgetMs: number,
  step: number
): Promise<ReachReply> {
  const latest = await getRun(runId);
  const status =
    latest.body && typeof latest.body === "object"
      ? (latest.body as { status?: unknown }).status
      : undefined;
  if (status !== "READY" && status !== "RUNNING" && status !== "STOPPING") {
    return latest;
  }
  const wait = PENDING_POLL_MS[Math.min(step, PENDING_POLL_MS.length - 1)];
  if (Date.now() - started + wait > budgetMs) {
    return latest;
  }
  await sleep(wait);
  return pollRun(runId, started, budgetMs, step + 1);
}
