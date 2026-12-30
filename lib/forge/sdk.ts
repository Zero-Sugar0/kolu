// Forge SDK: a typed client for the team's tool gateway, over its HTTP API.
//
// Endpoints used (from the gateway's own routers):
//   GET  /catalog/search              find catalog tools by the job
//   GET  /catalog/endpoints/{id}      one tool's parameters and price
//   POST /call/{id}                   call a catalog tool, a routed capability (treg.<capability>) or a team tool (<tool>/<path>)
//   GET  /tasks/{callId}              poll an async task (video, image, voice, music)
//   GET  /calls/{callId}              stored record of one call, including settled charged_micro
//   GET  /calls/{callId}/result       stored answer of a call whose response was lost
//   GET  /tools                       the team's own registered tools
//   GET  /orgs                        the token's teams, used to list provider resources
//   GET  /orgs/{orgId}/provider-resources  cloned voices and similar team objects
//   GET  /billing                     the team's billing state and balance
//   POST /tool-requests               file a request for a missing capability
//
// Auth: X-Treg-Token from the server environment only. It is never a tool input
// and is never returned to the model. X-Treg-Org names the team when the token is
// a personal sign-in token. X-Treg-Meta tags the owner for spend reconciliation
// on paid calls and is set here, never by the model. Free (`:free`) calls omit it.

const DEFAULT_BASE_URL = "https://treg.to";
const REQUEST_TIMEOUT_MS = 55_000;
const MICRO_PER_USD = 1_000_000;
const META_VALUE = /^[A-Za-z0-9._:-]{1,128}$/;

export type ForgeConfig = {
  baseUrl: string;
  token: string;
  org?: string;
};

export function forgeEnabled(): boolean {
  return Boolean(process.env.FORGE_API_KEY?.trim());
}

export function forgeConfig(): ForgeConfig {
  const token = process.env.FORGE_API_KEY?.trim();
  if (!token) {
    throw new Error("FORGE_API_KEY is not set");
  }
  return {
    baseUrl: (process.env.FORGE_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(
      /\/$/,
      ""
    ),
    org: process.env.FORGE_ORG?.trim() || undefined,
    token,
  };
}

export type Reply = {
  status: number;
  ok: boolean;
  body: unknown;
  costUsd: number | null;
  originalCostUsd: number | null;
  callId: string | null;
  servedBy: string | null;
  servedVia: string | null;
  refusedBy: "gateway" | "provider" | null;
  asyncDescriptor: AsyncDescriptor | null;
  resultState: string | null;
  upstreamFailed: string | null;
  routedTool: string | null;
  cacheHit: boolean;
  optedOutRows: number | null;
  routeVariant: string | null;
  replayed: boolean;
  errorCode: string | null;
  retryAfter: string | null;
};

export type AsyncDescriptor = {
  interval: number;
  maxAgeSeconds: number | null;
  pollEndpoint: string | null;
  statusPath: string | null;
  raw: unknown;
};

// X-Treg-Cost-Micro is an integer in micro-USD.
export function microToUsd(header: string | null): number | null {
  if (header === null || header.trim() === "") {
    return null;
  }
  const micro = Number(header);
  return Number.isFinite(micro) ? micro / MICRO_PER_USD : null;
}

export function customerMeta(userId: string): string | null {
  const value = userId.trim();
  if (!META_VALUE.test(value) || value.includes("@")) {
    return null;
  }
  return `customer=${value}`;
}

// The X-Treg-Async header carries the endpoint's async block as JSON:
// { poll: {endpoint, param}, status: {path, progress, success, ...}, result, interval, max_age }.
export function parseAsyncDescriptor(
  header: string | null
): AsyncDescriptor | null {
  if (!header) {
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(header);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const doc = raw as Record<string, unknown>;
  const poll = (doc.poll ?? {}) as Record<string, unknown>;
  const status = (doc.status ?? {}) as Record<string, unknown>;
  const interval =
    typeof doc.interval === "number" && doc.interval > 0 ? doc.interval : 30;
  const maxAge =
    typeof doc.max_age === "number" && doc.max_age > 0 ? doc.max_age : null;
  return {
    interval,
    maxAgeSeconds: maxAge,
    pollEndpoint: typeof poll.endpoint === "string" ? poll.endpoint : null,
    raw,
    statusPath: typeof status.path === "string" ? status.path : null,
  };
}

function parseCount(header: string | null): number | null {
  if (header === null || header.trim() === "") {
    return null;
  }
  const value = Number(header);
  return Number.isFinite(value) ? value : null;
}

async function readReply(response: Response): Promise<Reply> {
  const text = await response.text();
  let body: unknown = text;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  const { headers } = response;
  return {
    asyncDescriptor: parseAsyncDescriptor(headers.get("X-Treg-Async")),
    body,
    cacheHit: headers.get("X-Treg-Cache") === "hit",
    callId: headers.get("X-Treg-Call-Id"),
    costUsd: microToUsd(headers.get("X-Treg-Cost-Micro")),
    errorCode: headers.get("X-Treg-Error-Code"),
    ok: response.ok,
    optedOutRows: parseCount(headers.get("X-Treg-Opted-Out-Rows")),
    originalCostUsd: microToUsd(headers.get("X-Treg-Original-Cost-Micro")),
    refusedBy:
      headers.get("X-Treg-Error") === "1"
        ? "gateway"
        : response.ok
          ? null
          : "provider",
    replayed: headers.get("X-Treg-Idempotent-Replay") === "true",
    resultState: headers.get("X-Treg-Result-State"),
    retryAfter: headers.get("Retry-After"),
    routedTool: headers.get("X-Treg-Routed-Tool"),
    routeVariant: headers.get("X-Treg-Route-Variant"),
    servedBy: headers.get("X-Treg-Served-By"),
    servedVia: headers.get("X-Treg-Served-Via"),
    status: response.status,
    upstreamFailed: headers.get("X-Treg-Upstream-Failed"),
  };
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function send(
  method: Method,
  path: string,
  options: {
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
    headers?: Record<string, string>;
    userId?: string;
    // Free catalog calls (`:free` / dailyFree) must not carry X-Treg-Meta.
    omitMeta?: boolean;
  } = {}
): Promise<Reply> {
  const config = forgeConfig();
  const url = new URL(`${config.baseUrl}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  const meta =
    options.omitMeta || !options.userId ? null : customerMeta(options.userId);
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Treg-Token": config.token,
    ...(config.org ? { "X-Treg-Org": config.org } : {}),
    ...(meta ? { "X-Treg-Meta": meta } : {}),
    ...(options.headers ?? {}),
  };
  const hasBody = options.body !== undefined;
  if (hasBody) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(url, {
    body: hasBody ? JSON.stringify(options.body) : undefined,
    headers,
    method,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  return readReply(response);
}

// Validates a catalog or team tool id before it becomes a URL path.
export function checkToolId(toolId: string): string {
  const id = toolId.trim().replace(/^\/+/, "");
  if (!id || /\s/.test(id) || id.includes("..") || id.includes("?")) {
    throw new Error(`"${toolId}" is not a valid tool id.`);
  }
  return id;
}

export type RouteVariant = "pro" | "flash";

export type CallOptions = {
  method?: Method;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  maxCostUsd?: number;
  headers?: Record<string, string>;
  userId?: string;
  route?: RouteVariant;
  dailyFree?: boolean;
  liveRefresh?: boolean;
};

function endpointWithOptions(endpointId: string, options: CallOptions): string {
  let id = checkToolId(endpointId);
  if (options.route && !/:(pro|flash)$/.test(id) && !id.includes(":free")) {
    id = `${id}:${options.route}`;
  }
  if (options.dailyFree && !id.endsWith(":free") && !id.includes(":free")) {
    id = `${id}:free`;
  }
  return checkToolId(id);
}

export function isFreeForgeCall(
  endpointId: string,
  dailyFree?: boolean
): boolean {
  return dailyFree === true || endpointId.includes(":free");
}

// Calls a catalog tool, a routed capability (routed ids start with "treg.") or a team tool.
export function call(
  endpointId: string,
  options: CallOptions = {}
): Promise<Reply> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }
  if (options.maxCostUsd !== undefined) {
    headers["X-Treg-Route-Max-Cost"] = options.maxCostUsd.toFixed(4);
  }
  if (options.route && !headers["X-Treg-Route"]) {
    headers["X-Treg-Route"] = options.route;
  }
  if (options.liveRefresh) {
    headers["Cache-Control"] = "no-cache";
  }
  const resolvedId = endpointWithOptions(endpointId, options);
  return send(
    options.method ?? (options.body === undefined ? "GET" : "POST"),
    `/call/${resolvedId}`,
    {
      body: options.body,
      headers,
      omitMeta: isFreeForgeCall(resolvedId, options.dailyFree),
      query: options.query,
      userId: options.userId,
    }
  );
}

// One poll of an async task. The view it returns carries state, retry_after and max_wait.
export function task(callId: string, userId?: string): Promise<Reply> {
  return send("GET", `/tasks/${encodeURIComponent(callId)}`, { userId });
}

export type CallResultOptions = {
  offset?: number;
  maxChars?: number;
  fields?: string[];
  maxItems?: number;
  userId?: string;
};

export function callResult(
  callId: string,
  options: CallResultOptions = {}
): Promise<Reply> {
  return send("GET", `/calls/${encodeURIComponent(callId)}/result`, {
    query: {
      fields: options.fields?.length ? options.fields.join(",") : undefined,
      limit: options.maxChars,
      max_chars: options.maxChars,
      max_items: options.maxItems,
      offset: options.offset,
    },
    userId: options.userId,
  });
}

export function catalogSearch(params: {
  q?: string;
  limit?: number;
  addedWithinDays?: number;
  sort?: string;
  userId?: string;
}): Promise<Reply> {
  return send("GET", "/catalog/search", {
    query: {
      added_within_days: params.addedWithinDays,
      limit: params.limit,
      q: params.q ?? "",
      sort: params.sort,
    },
    userId: params.userId,
  });
}

export function catalogEndpoint(
  endpointId: string,
  userId?: string
): Promise<Reply> {
  return send(
    "GET",
    `/catalog/endpoints/${encodeURIComponent(checkToolId(endpointId))}`,
    { userId }
  );
}

export function teamTools(userId?: string): Promise<Reply> {
  return send("GET", "/tools", { userId });
}

export function billing(userId?: string): Promise<Reply> {
  return send("GET", "/billing", { userId });
}

export function listOrgs(userId?: string): Promise<Reply> {
  return send("GET", "/orgs", { userId });
}

export function providerResources(input: {
  orgId: string | number;
  provider?: string;
  kind?: string;
  userId?: string;
}): Promise<Reply> {
  return send(
    "GET",
    `/orgs/${encodeURIComponent(String(input.orgId))}/provider-resources`,
    {
      query: {
        kind: input.kind,
        provider: input.provider,
        source: "platform",
      },
      userId: input.userId,
    }
  );
}

// The stored record of one call: its status, cost and any slow-job charge.
export function callRecord(callId: string, userId?: string): Promise<Reply> {
  return send("GET", `/calls/${encodeURIComponent(callId)}`, { userId });
}

// Tells the gateway whether a call was useful. Not billed.
export function submitFeedback(
  body: {
    category: "quality" | "pricing" | "friction" | "other";
    message: string;
    call_ids?: string[];
    endpoint_id?: string;
  },
  userId?: string
): Promise<Reply> {
  return send("POST", "/feedback", { body, userId });
}

// Rates a call's answer. Retries return the first review, so they are safe.
export function submitReview(
  body: {
    call_id: string;
    usefulness: "useful" | "partly" | "not_useful" | "not_sure";
    reason?: string;
    rows?: { index: number; field: string; verdict: string }[];
    basis?: "impression" | "bounced" | "cross_checked" | "user_said";
  },
  userId?: string
): Promise<Reply> {
  return send("POST", "/reviews", { body, userId });
}

// Records later evidence about a call, such as an email that bounced. Used to
// improve which providers are picked.
export function submitMark(
  body: {
    call_id: string;
    basis: "bounced" | "cross_checked" | "user_said" | "impression";
    items?: { index?: number; field?: string; verdict: string }[];
    checked?: number;
    evidence_call_id?: string;
    note?: string;
    replaces?: string;
  },
  userId?: string
): Promise<Reply> {
  return send("POST", "/marks", { body, userId });
}

export function toolRequest(
  capability: string,
  userId?: string
): Promise<Reply> {
  return send("POST", "/tool-requests", {
    body: { capability, source: "yed" },
    userId,
  });
}

const SECRET_KEY =
  /secret|token|password|credential|api[_-]?key|authorization/i;

export function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY.test(key)) {
      continue;
    }
    copy[key] = redactSecrets(item);
  }
  return copy;
}

const WALLET_KEYS = [
  "balance_micro",
  "topup_url",
  "purchased_balance_micro",
  "recovery",
];

export function publicErrorBody(reply: Reply): unknown {
  if (reply.refusedBy !== "gateway") {
    return reply.body;
  }
  const text =
    typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body);
  if (
    WALLET_KEYS.some((key) => text.includes(key)) ||
    reply.status === 402 ||
    reply.status === 403
  ) {
    if (reply.status === 402 && text.includes("route_max_cost")) {
      return {
        error: "route_max_cost",
        message:
          "This call would cost more than the cap. Ask for fewer rows, or raise maxCostUsd.",
      };
    }
    return {
      error: reply.errorCode ?? "catalog_unavailable",
      message:
        "The catalog could not run this call. Try again later, or use a different tool.",
    };
  }
  return reply.body;
}

// Clips a large answer so it cannot fill the model's context. The cut is marked.
export function clip(value: unknown, maxChars = 24_000): unknown {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (text === undefined || text.length <= maxChars) {
    return value;
  }
  return {
    note: "The answer was cut to fit. Ask for a narrower query, page the stored result with forgeCallResult, or send output.next_cursor back as cursor to see the next page.",
    preview: text.slice(0, maxChars),
    totalChars: text.length,
    truncated: true,
  };
}
