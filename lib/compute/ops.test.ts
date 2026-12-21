import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  flagRows,
  groupSum,
  matchRows,
  percentChange,
  ratio,
  sum,
  variance,
} from "@/lib/compute/ops";

describe("sum and ratio", () => {
  it("rounds to cents and refuses a zero denominator", () => {
    assert.equal(sum([0.1, 0.2]), 0.3);
    assert.equal(ratio(3, 2), 1.5);
    assert.equal(ratio(3, 0), null);
  });
});

describe("percentChange and variance", () => {
  it("gives the change against the starting value, and null from zero", () => {
    assert.equal(percentChange(200, 300), 50);
    assert.equal(percentChange(0, 5), null);
    assert.deepEqual(variance(90, 100), { difference: -10, percent: -10 });
  });
});

describe("groupSum and flagRows", () => {
  it("totals per key, largest first, and flags rows past a threshold", () => {
    const rows = [
      { amount: 10, key: "a" },
      { amount: 30, key: "b" },
      { amount: 25, key: "a" },
    ];
    assert.deepEqual(groupSum(rows), [
      { key: "a", total: 35 },
      { key: "b", total: 30 },
    ]);
    assert.deepEqual(
      flagRows(rows, "above", 20).map((row) => row.key),
      ["b", "a"]
    );
  });
});

describe("matchRows", () => {
  it("pairs each row with the closest amount, and reports matches, mismatches and unpaired rows", () => {
    const left = [
      { amount: 100, key: "p1" },
      { amount: 50, key: "p2" },
      { amount: 20, key: "p3" },
      { amount: 10, key: "p4" },
    ];
    const right = [
      { amount: 100.2, key: "p1" },
      { amount: 80, key: "p2" },
      { amount: 50, key: "p2" },
      { amount: 15, key: "p4" },
    ];
    const result = matchRows(left, right, 0.5);
    assert.deepEqual(result.matched, [
      { difference: -0.2, key: "p1" },
      { difference: 0, key: "p2" },
    ]);
    assert.deepEqual(result.mismatched, [{ difference: -5, key: "p4" }]);
    assert.deepEqual(result.unmatchedLeft, [{ amount: 20, key: "p3" }]);
    assert.deepEqual(result.unmatchedRight, [{ amount: 80, key: "p2" }]);
  });
});
