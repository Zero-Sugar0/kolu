import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import {
  call,
  callResult,
  catalogSearch,
  checkToolId,
  clip,
  isFreeForgeCall,
  microToUsd,
  parseAsyncDescriptor,
  task,
} from "./sdk";

type Seen = {
  method?: string;
  url?: string;
  headers: IncomingMessage["headers"];
  body: string;
};
let server: Server;
let seen: Seen[] = [];
let nextResponse: {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
} = {
  body: {},
  status: 200,
};

before(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      seen.push({
        body,
        headers: req.headers,
        method: req.method,
        url: req.url,
      });
      res.writeHead(nextResponse.status, {
        "Content-Type": "application/json",
        ...(nextResponse.headers ?? {}),
      });
      res.end(JSON.stringify(nextResponse.body));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  process.env.FORGE_API_KEY = "test-token";
  process.env.FORGE_BASE_URL = `http://127.0.0.1:${port}`;
  delete process.env.FORGE_ORG;
});

after(() => {
  server.close();
});

describe("parseAsyncDescriptor", () => {
  it("reads the real async block the gateway sends in X-Treg-Async", () => {
    const header = JSON.stringify({
      id_from: "request_id",
      interval: 10,
      max_age: 600,
      poll: {
        endpoint: "apollo.people.phone.result",
        param: { in: "pathParams", name: "request_id" },
      },
      result: { path: "webhook_result.people" },
      status: { path: "webhook_result.status", success: ["success"] },
    });
    const descriptor = parseAsyncDescriptor(header);
    assert.equal(descriptor?.interval, 10);
    assert.equal(descriptor?.maxAgeSeconds, 600);
    assert.equal(descriptor?.pollEndpoint, "apollo.people.phone.result");
    assert.equal(descriptor?.statusPath, "webhook_result.status");
  });

  it("uses a 30 second default interval when the block omits one", () => {
    assert.equal(parseAsyncDescriptor('{"status":{"path":"s"}}')?.interval, 30);
  });

  it("returns null for a missing or non-JSON header", () => {
    assert.equal(parseAsyncDescriptor(null), null);
    assert.equal(parseAsyncDescriptor("not json"), null);
  });
});

describe("microToUsd and clip", () => {
  it("converts micro-USD and rejects non-numbers", () => {
    assert.equal(microToUsd("250000"), 0.25);
    assert.equal(microToUsd("abc"), null);
    assert.equal(microToUsd(null), null);
  });

  it("passes short answers through and cuts long ones", () => {
    assert.deepEqual(clip({ a: 1 }), { a: 1 });
    const cut = clip("x".repeat(100), 20) as {
      truncated: boolean;
      totalChars: number;
    };
    assert.equal(cut.truncated, true);
    assert.equal(cut.totalChars, 100);
  });
});

describe("isFreeForgeCall", () => {
  it("treats dailyFree and a :free id as free", () => {
    assert.equal(isFreeForgeCall("treg.people.email.find", true), true);
    assert.equal(isFreeForgeCall("treg.people.email.find:free"), true);
    assert.equal(isFreeForgeCall("treg.people.email.find:flash:free"), true);
    assert.equal(isFreeForgeCall("treg.people.email.find"), false);
  });
});

describe("checkToolId", () => {
  it("accepts dotted catalog ids and team tool paths", () => {
    assert.equal(
      checkToolId("treg.people.email.find"),
      "treg.people.email.find"
    );
    assert.equal(
      checkToolId("/intercom/conversations"),
      "intercom/conversations"
    );
  });

  it("rejects ids that could escape the path", () => {
    assert.throws(() => checkToolId("a/../b"));
    assert.throws(() => checkToolId("a?b=1"));
    assert.throws(() => checkToolId("has space"));
  });
});

describe("HTTP requests", () => {
  it("sends a routed call as a POST with the token, the body and the cost cap", async () => {
    seen = [];
    nextResponse = {
      body: { _treg: { served_by: "x" }, output: { email: "a@b.co" }, raw: {} },
      headers: {
        "X-Treg-Call-Id": "call_1",
        "X-Treg-Cost-Micro": "2500",
        "X-Treg-Served-By": "provider-a",
      },
      status: 200,
    };
    const reply = await call("treg.people.email.find", {
      body: { domain: "acme.com", full_name: "Jane Smith" },
      headers: { "X-Treg-Route-Verify": "true" },
      maxCostUsd: 0.5,
    });
    const [request] = seen;
    assert.equal(request.method, "POST");
    assert.equal(request.url, "/call/treg.people.email.find");
    assert.equal(request.headers["x-treg-token"], "test-token");
    assert.equal(request.headers["x-treg-route-verify"], "true");
    assert.equal(request.headers["x-treg-route-max-cost"], "0.5000");
    assert.equal(request.headers["x-treg-meta"], undefined);
    assert.deepEqual(JSON.parse(request.body), {
      domain: "acme.com",
      full_name: "Jane Smith",
    });
    assert.equal(reply.ok, true);
    assert.equal(reply.callId, "call_1");
    assert.equal(reply.costUsd, 0.0025);
    assert.equal(reply.servedBy, "provider-a");
  });

  it("reads a gateway refusal as the gateway's own", async () => {
    seen = [];
    nextResponse = {
      body: { detail: "over budget" },
      headers: { "X-Treg-Error": "1" },
      status: 402,
    };
    const reply = await call("treg.people.email.verify", {
      body: { email: "x@y.co" },
    });
    assert.equal(reply.ok, false);
    assert.equal(reply.refusedBy, "gateway");
  });

  it("sends a catalog search with its query parameters and no body", async () => {
    seen = [];
    nextResponse = { body: { rows: [] }, status: 200 };
    await catalogSearch({
      addedWithinDays: 30,
      limit: 5,
      q: "backlinks",
      sort: "newest",
    });
    const [request] = seen;
    assert.equal(request.method, "GET");
    assert.match(request.url ?? "", /^\/catalog\/search\?/);
    assert.match(request.url ?? "", /q=backlinks/);
    assert.match(request.url ?? "", /added_within_days=30/);
    assert.equal(request.body, "");
  });

  it("tags the owner, route, free option and live refresh on a call", async () => {
    seen = [];
    nextResponse = {
      body: { output: {} },
      headers: {
        "X-Treg-Cache": "hit",
        "X-Treg-Call-Id": "call_2",
        "X-Treg-Cost-Micro": "0",
        "X-Treg-Idempotent-Replay": "true",
        "X-Treg-Original-Cost-Micro": "2500",
        "X-Treg-Result-State": "empty",
        "X-Treg-Served-Via": "own-key-fallback",
      },
      status: 200,
    };
    const reply = await call("treg.people.email.find", {
      body: { domain: "acme.com", full_name: "Jane Smith" },
      dailyFree: true,
      liveRefresh: true,
      maxCostUsd: 0.25,
      route: "flash",
      userId: "user-123",
    });
    const [request] = seen;
    assert.equal(request.url, "/call/treg.people.email.find:flash:free");
    assert.equal(request.headers["x-treg-meta"], undefined);
    assert.equal(request.headers["x-treg-route"], "flash");
    assert.equal(request.headers["cache-control"], "no-cache");
    assert.equal(request.headers["x-treg-route-max-cost"], "0.2500");
    assert.equal(reply.replayed, true);
    assert.equal(reply.costUsd, 0);
    assert.equal(reply.originalCostUsd, 0.0025);
    assert.equal(reply.resultState, "empty");
    assert.equal(reply.servedVia, "own-key-fallback");
    assert.equal(reply.cacheHit, true);
  });

  it("tags a paid call with the owner and omits the tag on a free call", async () => {
    seen = [];
    nextResponse = { body: { output: {} }, status: 200 };
    await call("treg.people.email.find", {
      body: { domain: "acme.com", full_name: "Jane Smith" },
      userId: "user-123",
    });
    assert.equal(seen[0]?.headers["x-treg-meta"], "customer=user-123");

    seen = [];
    await call("treg.people.email.find:free", {
      body: { domain: "acme.com", full_name: "Jane Smith" },
      userId: "user-123",
    });
    assert.equal(seen[0]?.url, "/call/treg.people.email.find:free");
    assert.equal(seen[0]?.headers["x-treg-meta"], undefined);
  });

  it("reads a stored result with paging and projection query parameters", async () => {
    seen = [];
    nextResponse = { body: { stored: true }, status: 200 };
    await callResult("call_9", {
      fields: ["items[].name"],
      maxChars: 100,
      maxItems: 5,
      offset: 20,
      userId: "user-123",
    });
    const [request] = seen;
    assert.match(request.url ?? "", /^\/calls\/call_9\/result\?/);
    assert.match(request.url ?? "", /offset=20/);
    assert.match(request.url ?? "", /max_chars=100/);
    assert.match(request.url ?? "", /limit=100/);
    assert.match(request.url ?? "", /max_items=5/);
    assert.match(request.url ?? "", /fields=items/);
  });

  it("polls a task at its own path", async () => {
    seen = [];
    nextResponse = { body: { retry_after: 30, state: "pending" }, status: 200 };
    const reply = await task("call/with spaces");
    assert.equal(seen[0].url, "/tasks/call%2Fwith%20spaces");
    assert.equal((reply.body as { state: string }).state, "pending");
  });
});
