import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isEmptyCompletedOutput,
  readRun,
  runOutcomeOf,
  settlementCostFromRun,
} from "./result";

describe("reach run result", () => {
  it("treats READY and RUNNING as pending", () => {
    assert.equal(runOutcomeOf({ status: "RUNNING" }), "PENDING");
    assert.equal(
      readRun({ runId: "01JGXYZABCDEFGHJKMNPQRSTVW", status: "READY" }).pending,
      true
    );
  });

  it("succeeds only when the provider answered without an error", () => {
    assert.equal(
      runOutcomeOf({
        providerResponse: { httpStatus: 200 },
        status: "COMPLETED",
      }),
      "SUCCEEDED"
    );
    assert.equal(
      runOutcomeOf({
        providerResponse: { error: { message: "no match" }, httpStatus: 404 },
        status: "COMPLETED",
      }),
      "FAILED"
    );
  });

  it("flags an empty completed result so another endpoint can be tried", () => {
    assert.equal(
      isEmptyCompletedOutput({
        output: { items: [] },
        resultCount: 0,
        status: "COMPLETED",
      }),
      true
    );
    assert.equal(
      isEmptyCompletedOutput({
        output: { name: "Acme" },
        status: "COMPLETED",
      }),
      false
    );
  });

  it("settles the real cost only after the run is terminal", () => {
    assert.equal(
      settlementCostFromRun({ cost: { value: 0.04 }, status: "RUNNING" }),
      null
    );
    assert.equal(
      settlementCostFromRun({ cost: { value: 0.04 }, status: "COMPLETED" }),
      0.04
    );
  });
});
