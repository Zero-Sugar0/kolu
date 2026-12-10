// Forge SDK: a typed client for the team's tool gateway, over its HTTP API.
//
// Endpoints used (from the gateway's own routers):
//   GET  /catalog/search              find catalog tools by the job
//   GET  /catalog/endpoints/{id}      one tool's parameters and price
//   POST /call/{id}                   call a catalog tool, a routed capability (treg.<capability>) or a team tool (<tool>/<path>)
//   GET  /tasks/{callId}              poll an async task (video, image, voice, music)
//   GET  /calls/{callId}/result       stored answer of a call whose response was lost
//   GET  /tools                       the team's own registered tools
//   GET  /billing                     the team's billing state and balance
//   POST /tool-requests               file a request for a missing capability
//
// Auth: X-Treg-Token from the server environment only. It is never a tool input
// and is never returned to the model. X-Treg-Org names the team when the token is
// a personal sign-in token.

const DEFAULT_BASE_URL = "https://treg.to";
const REQUEST_TIMEOUT_MS = 55_000;
const MICRO_PER_USD = 1_000_000;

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
  callId: string | null;
  servedBy: string | null;
  refusedBy: "gateway" | "provider" | null;
  asyncDescriptor: AsyncDescriptor | null;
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
    callId: headers.get("X-Treg-Call-Id"),
    costUsd: microToUsd(headers.get("X-Treg-Cost-Micro")),
    ok: response.ok,
    refusedBy:
      headers.get("X-Treg-Error") === "1"
        ? "gateway"
        : response.ok
          ? null
          : "provider",
    servedBy: headers.get("X-Treg-Served-By"),
    status: response.status,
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
  } = {}
): Promise<Reply> {
  const config = forgeConfig();
  const url = new URL(`${config.baseUrl}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Treg-Token": config.token,
    ...(config.org ? { "X-Treg-Org": config.org } : {}),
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

export type CallOptions = {
  method?: Method;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  maxCostUsd?: number;
  headers?: Record<string, string>;
};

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
  return send(
    options.method ?? (options.body === undefined ? "GET" : "POST"),
    `/call/${checkToolId(endpointId)}`,
    {
      body: options.body,
      headers,
      query: options.query,
    }
  );
}

// One poll of an async task. The view it returns carries state, retry_after and max_wait.
export function task(callId: string): Promise<Reply> {
  return send("GET", `/tasks/${encodeURIComponent(callId)}`);
}

export function callResult(callId: string): Promise<Reply> {
  return send("GET", `/calls/${encodeURIComponent(callId)}/result`);
}

export function catalogSearch(params: {
  q?: string;
  limit?: number;
  addedWithinDays?: number;
  sort?: string;
}): Promise<Reply> {
  return send("GET", "/catalog/search", {
    query: {
      added_within_days: params.addedWithinDays,
      limit: params.limit,
      q: params.q ?? "",
      sort: params.sort,
    },
  });
}

export function catalogEndpoint(endpointId: string): Promise<Reply> {
  return send(
    "GET",
    `/catalog/endpoints/${encodeURIComponent(checkToolId(endpointId))}`
  );
}

export function teamTools(): Promise<Reply> {
  return send("GET", "/tools");
}

export function billing(): Promise<Reply> {
  return send("GET", "/billing");
}

// The stored record of one call: its status, cost and any slow-job charge.
export function callRecord(callId: string): Promise<Reply> {
  return send("GET", `/calls/${encodeURIComponent(callId)}`);
}

// Tells the gateway whether a call was useful. Not billed.
export function submitFeedback(body: {
  category: "quality" | "pricing" | "friction" | "other";
  message: string;
  call_ids?: string[];
  endpoint_id?: string;
}): Promise<Reply> {
  return send("POST", "/feedback", { body });
}

// Rates a call's answer. Retries return the first review, so they are safe.
export function submitReview(body: {
  call_id: string;
  usefulness: "useful" | "partly" | "not_useful" | "not_sure";
  reason?: string;
  rows?: { index: number; field: string; verdict: string }[];
  basis?: "impression" | "bounced" | "cross_checked" | "user_said";
}): Promise<Reply> {
  return send("POST", "/reviews", { body });
}

// Records later evidence about a call, such as an email that bounced. Used to
// improve which providers are picked.
export function submitMark(body: {
  call_id: string;
  basis: "bounced" | "cross_checked" | "user_said" | "impression";
  items?: { index?: number; field?: string; verdict: string }[];
  checked?: number;
  evidence_call_id?: string;
  note?: string;
  replaces?: string;
}): Promise<Reply> {
  return send("POST", "/marks", { body });
}

export function toolRequest(capability: string): Promise<Reply> {
  return send("POST", "/tool-requests", {
    body: { capability, source: "yed" },
  });
}

// Clips a large answer so it cannot fill the model's context. The cut is marked.
export function clip(value: unknown, maxChars = 24_000): unknown {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (text === undefined || text.length <= maxChars) {
    return value;
  }
  return {
    note: "The answer was cut to fit. Ask for a narrower query, or send output.next_cursor back as cursor to see the next page.",
    preview: text.slice(0, maxChars),
    totalChars: text.length,
    truncated: true,
  };
}
