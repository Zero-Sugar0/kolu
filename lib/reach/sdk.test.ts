import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import {
  catalogRunInput,
  checkEndpoint,
  discover,
  getRun,
  listRuns,
  normalizeDiscoverBody,
  providerCostFromRun,
  run,
  stopRun,
  unitPriceUsd,
} from "./sdk";

type Seen = {
  body: string;
  headers: IncomingMessage["headers"];
  method?: string;
  url?: string;
};

let server: Server;
let seen: Seen[] = [];
let nextStatus = 200;
let nextBody: unknown = {};
let routes: Record<string, { body: unknown; status: number }> = {};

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
      const route = routes[`${req.method} ${req.url}`];
      res.writeHead(route?.status ?? nextStatus, {
        "Content-Type": "application/json",
        "x-request-id": "req_test",
      });
      res.end(JSON.stringify(route?.body ?? nextBody));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  process.env.REACH_API_KEY = "test-token";
  process.env.REACH_BASE_URL = `http://127.0.0.1:${port}`;
});

after(() => {
  server.close();
});

describe("reach catalog client", () => {
  it("rejects an endpoint path that could leave the catalog", () => {
    assert.throws(() => checkEndpoint("../secret"), /not a catalog endpoint/);
    assert.equal(checkEndpoint("/person/enrich"), "/person/enrich");
  });

  it("reads a settled provider cost from cost, then from billing", () => {
    assert.equal(
      providerCostFromRun({ cost: { currency: "USD", value: 0.04 } }),
      0.04
    );
    assert.equal(
      providerCostFromRun({
        billing: {
          reportedCost: { currency: "USD", unit: "MICRO_DOLLAR", value: 3000 },
        },
      }),
      0.003
    );
    assert.equal(
      providerCostFromRun({ price: { amount: { value: 0.02 } } }),
      0.02
    );
  });

  it("reads a listed unit price, including a flat fee", () => {
    assert.equal(
      unitPriceUsd({ price: { amount: { currency: "USD", value: 0.03 } } }),
      0.03
    );
    assert.equal(
      unitPriceUsd({
        price: {
          amount: { value: 0.02 },
          flatFee: { value: 0.01 },
        },
      }),
      0.03
    );
    assert.equal(unitPriceUsd({}), null);
  });

  it("wraps a flat run input as the body and keeps query and path apart", () => {
    assert.deepEqual(catalogRunInput({ input: { domain: "acme.com" } }), {
      body: { domain: "acme.com" },
    });
    assert.deepEqual(
      catalogRunInput({
        input: {
          body: { filter: "public" },
          pathParams: { userId: "123" },
          queryParams: { limit: 10 },
        },
      }),
      {
        body: { filter: "public" },
        pathParams: { userId: "123" },
        queryParams: { limit: 10 },
      }
    );
  });

  it("keeps results on a modern discover reply", () => {
    assert.deepEqual(
      normalizeDiscoverBody({
        items: [{ endpoint: "/search", provider: "exa" }],
        total: 1,
      }),
      {
        count: 1,
        items: [{ endpoint: "/search", provider: "exa" }],
        results: [{ endpoint: "/search", provider: "exa" }],
        total: 1,
      }
    );
  });

  it("searches the current discover route with the bearer key", async () => {
    seen = [];
    routes = {};
    nextStatus = 200;
    nextBody = {
      items: [{ endpoint: "/search", provider: "exa" }],
      total: 1,
    };
    const reply = await discover({
      limit: 3,
      query: "company news",
      readonly: true,
      tags: ["free"],
    });
    assert.equal(reply.ok, true);
    assert.equal(seen[0]?.method, "POST");
    assert.equal(seen[0]?.url, "/v1/discover/endpoints");
    assert.equal(seen[0]?.headers.authorization, "Bearer test-token");
    assert.deepEqual(JSON.parse(seen[0]?.body ?? "{}"), {
      limit: 3,
      q: "company news",
      readonly: true,
      tags: ["free"],
    });
    assert.deepEqual((reply.body as { results: unknown[] }).results, [
      { endpoint: "/search", provider: "exa" },
    ]);
  });

  it("falls back to the legacy discover route when the new one is missing", async () => {
    seen = [];
    routes = {
      "POST /v1/discover/endpoints": {
        body: { message: "missing" },
        status: 404,
      },
    };
    nextStatus = 200;
    nextBody = { count: 0, query: "company news", results: [] };
    const reply = await discover({ query: "company news" });
    assert.equal(reply.ok, true);
    assert.equal(seen[1]?.url, "/v1/discover");
    assert.deepEqual(JSON.parse(seen[1]?.body ?? "{}"), {
      query: "company news",
    });
  });

  it("runs a provider endpoint with composite input, a cost cap, and an idempotency key", async () => {
    seen = [];
    routes = {};
    nextStatus = 200;
    nextBody = { output: { name: "Acme" }, status: "COMPLETED" };
    const reply = await run({
      endpoint: "/company/enrich",
      idempotencyKey: "reach-test-1",
      input: { domain: "acme.com" },
      maxCostUsd: 0.25,
      provider: "people",
    });
    assert.equal(reply.status, 200);
    assert.equal(seen[0]?.url, "/v1/run");
    assert.equal(seen[0]?.headers["idempotency-key"], "reach-test-1");
    assert.deepEqual(JSON.parse(seen[0]?.body ?? "{}"), {
      endpoint: "/company/enrich",
      input: { body: { domain: "acme.com" } },
      maxCost: 0.25,
      provider: "people",
    });
  });

  it("reads a run slice and can stop a run", async () => {
    seen = [];
    routes = {};
    nextStatus = 200;
    nextBody = { runId: "01JGXYZABCDEFGHJKMNPQRSTVW", status: "RUNNING" };
    await getRun("01JGXYZABCDEFGHJKMNPQRSTVW", {
      output: "slice",
      outputOffset: 100,
    });
    assert.equal(
      seen[0]?.url,
      "/v1/runs/01JGXYZABCDEFGHJKMNPQRSTVW?output=slice&outputOffset=100"
    );
    await listRuns({ limit: 5, status: "RUNNING" });
    assert.equal(seen[1]?.url, "/v1/runs?limit=5&status=RUNNING");
    nextStatus = 202;
    nextBody = {
      message: "stopping",
      runId: "01JGXYZABCDEFGHJKMNPQRSTVW",
      status: "STOPPING",
    };
    const stopped = await stopRun("01JGXYZABCDEFGHJKMNPQRSTVW");
    assert.equal(stopped.status, 202);
    assert.equal(seen[2]?.url, "/v1/runs/01JGXYZABCDEFGHJKMNPQRSTVW/stop");
  });
});
