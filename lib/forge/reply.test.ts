import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { forgeReplyForAgent } from "./reply";
import type { Reply } from "./sdk";

function reply(overrides: Partial<Reply> = {}): Reply {
  return {
    asyncDescriptor: null,
    body: { ok: true },
    cacheHit: false,
    callId: "call_1",
    costUsd: 0.01,
    errorCode: null,
    ok: true,
    optedOutRows: null,
    originalCostUsd: null,
    refusedBy: null,
    replayed: false,
    resultState: null,
    retryAfter: null,
    routedTool: null,
    routeVariant: null,
    servedBy: "provider-a",
    servedVia: null,
    status: 200,
    upstreamFailed: null,
    ...overrides,
  };
}

describe("forgeReplyForAgent", () => {
  it("surfaces empty, cache, fallback and routed-tool signals", () => {
    const out = forgeReplyForAgent(
      reply({
        cacheHit: true,
        resultState: "empty",
        routedTool: "treg.web.search",
        servedVia: "own-key-fallback",
      })
    );
    assert.equal(out.resultState, "empty");
    assert.equal(out.cacheHit, true);
    assert.equal(out.servedVia, "own-key-fallback");
    assert.equal(out.routedTool, "treg.web.search");
    assert.match(out.guidance ?? "", /own key failed/);
  });

  it("tells the agent not to retry a 451 opt-out", () => {
    const out = forgeReplyForAgent(
      reply({ ok: false, refusedBy: "gateway", status: 451 })
    );
    assert.match(out.guidance ?? "", /opted out/);
  });

  it("hides a team wallet refusal from the agent", () => {
    const out = forgeReplyForAgent(
      reply({
        body: { balance_micro: 12, topup_url: "https://treg.to/topup" },
        ok: false,
        refusedBy: "gateway",
        status: 402,
      })
    );
    assert.equal(JSON.stringify(out.body).includes("topup_url"), false);
  });
});
