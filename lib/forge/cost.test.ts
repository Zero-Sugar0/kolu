import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chargedUsdFromRecord,
  providerCostFromReply,
  recordLooksSettled,
} from "./cost";

describe("providerCostFromReply", () => {
  it("bills the header cost on a first call", () => {
    assert.equal(
      providerCostFromReply({
        alreadyBilled: false,
        costUsd: 0.02,
        originalCostUsd: null,
        replayed: false,
      }),
      0.02
    );
  });

  it("does not bill a replay of a call that was already billed", () => {
    assert.equal(
      providerCostFromReply({
        alreadyBilled: true,
        costUsd: 0,
        originalCostUsd: 0.02,
        replayed: true,
      }),
      0
    );
  });

  it("bills the original charge when a replay was never billed", () => {
    assert.equal(
      providerCostFromReply({
        alreadyBilled: false,
        costUsd: 0,
        originalCostUsd: 0.02,
        replayed: true,
      }),
      0.02
    );
  });
});

describe("chargedUsdFromRecord", () => {
  it("reads the settled charged_micro from the call record", () => {
    assert.equal(chargedUsdFromRecord({ charged_micro: 2500 }), 0.0025);
  });

  it("falls back to the call row when the top-level charge is missing", () => {
    assert.equal(
      chargedUsdFromRecord({ call: { cost_charged_micro: 1000 } }),
      0.001
    );
  });
});

describe("recordLooksSettled", () => {
  it("treats a finished async task or a settle ledger row as final", () => {
    assert.equal(
      recordLooksSettled({ async_task: { state: "succeeded" } }),
      true
    );
    assert.equal(recordLooksSettled({ ledger: [{ kind: "settle" }] }), true);
    assert.equal(
      recordLooksSettled({ async_task: { state: "pending" } }),
      false
    );
  });
});
