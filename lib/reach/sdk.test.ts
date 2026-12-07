import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import {
  checkEndpoint,
  discover,
  providerCostFromRun,
  run,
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
      res.writeHead(nextStatus, { "Content-Type": "application/json" });
      res.end(JSON.stringify(nextBody));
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

  it("reads a settled provider cost in micro dollars", () => {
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

  it("reads a listed unit price", () => {
    assert.equal(
      unitPriceUsd({ price: { amount: { currency: "USD", value: 0.03 } } }),
      0.03
    );
    assert.equal(unitPriceUsd({}), null);
  });

  it("searches with the bearer key and does not send the key in the body", async () => {
    seen = [];
    nextStatus = 200;
    nextBody = { count: 0, query: "company news", results: [] };
    const reply = await discover({ limit: 3, query: "company news" });
    assert.equal(reply.ok, true);
    assert.equal(seen[0]?.method, "POST");
    assert.equal(seen[0]?.url, "/v1/discover");
    assert.equal(seen[0]?.headers.authorization, "Bearer test-token");
    assert.deepEqual(JSON.parse(seen[0]?.body ?? "{}"), {
      limit: 3,
      query: "company news",
    });
  });

  it("runs a provider endpoint with the inspected input", async () => {
    seen = [];
    nextStatus = 200;
    nextBody = { output: { name: "Acme" }, status: "COMPLETED" };
    const reply = await run({
      endpoint: "/company/enrich",
      input: { domain: "acme.com" },
      provider: "people",
    });
    assert.equal(reply.status, 200);
    assert.equal(seen[0]?.url, "/v1/run");
    assert.deepEqual(JSON.parse(seen[0]?.body ?? "{}"), {
      endpoint: "/company/enrich",
      input: { domain: "acme.com" },
      provider: "people",
    });
  });
});
