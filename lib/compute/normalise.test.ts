import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTool } from "@/lib/ai/tools/calculate";

// The calculator tool, as its execute function is typed for these tests.
const tool = calculateTool as unknown as {
  execute: (input: unknown) => Promise<{ result: unknown }>;
};

function errorOf(read: { error: string } | { input: unknown }): string {
  if ("error" in read) {
    return read.error;
  }
  throw new Error("expected an error, got an input");
}

import { normaliseCalculateInput } from "@/lib/compute/normalise";

// The exact inputs the agent sent in the failed calls, and what each must become.
describe("the calculator reads the inputs the agent actually sends", () => {
  it("reads rows sent as a JSON list of objects inside a string", () => {
    const read = normaliseCalculateInput({
      op: "groupSum",
      rows: '[{"amount": 2500, "key": "A"}, {"amount": 3200, "key": "B"}]',
    });
    assert.ok("input" in read, JSON.stringify(read));
  });

  it("reads a sum whose values are a JSON list in a string", () => {
    const read = normaliseCalculateInput({
      op: "sum",
      values: "[2500, 3200, 4100, 1500, 2800]",
    });
    assert.ok("input" in read);
    assert.deepEqual(read.input, {
      op: "sum",
      values: [2500, 3200, 4100, 1500, 2800],
    });
  });

  it("reads a sum whose values are comma-separated text", () => {
    const read = normaliseCalculateInput({
      op: "sum",
      values: "2500,3200,4100,1500,2800",
    });
    assert.ok("input" in read);
    assert.deepEqual(read.input, {
      op: "sum",
      values: [2500, 3200, 4100, 1500, 2800],
    });
  });

  it("reads percentChange whose figures are text", () => {
    const read = normaliseCalculateInput({
      from: "100",
      op: "percentChange",
      to: "150",
    });
    assert.deepEqual(read, {
      input: { from: 100, op: "percentChange", to: 150 },
    });
  });

  it("reads ratio whose figures are text", () => {
    const read = normaliseCalculateInput({
      denominator: "2",
      numerator: "3",
      op: "ratio",
    });
    assert.deepEqual(read, {
      input: { denominator: 2, numerator: 3, op: "ratio" },
    });
  });

  it("reads money written with currency signs and commas", () => {
    const read = normaliseCalculateInput({
      op: "sum",
      values: ["$2,500.00", "£3,200"],
    });
    assert.deepEqual(read, { input: { op: "sum", values: [2500, 3200] } });
  });
});

describe("the calculator says what to correct when it cannot read an input", () => {
  it("names the operation and the field that is missing", () => {
    const read = normaliseCalculateInput({ from: "100", op: "percentChange" });
    assert.ok("error" in read);
    assert.match(read.error, /percentChange needs to as a number/);
  });

  it("names an unknown operation and lists the ones that exist", () => {
    const read = normaliseCalculateInput({ op: "average", values: [1, 2] });
    assert.match(errorOf(read), /Unknown op "average"/);
    assert.match(errorOf(read), /percentChange/);
  });
});

describe("the calculator tool gives the exact figure", () => {
  it("sums the figures the agent wrote as text", async () => {
    const result = await tool.execute({
      op: "sum",
      values: "2500,3200,4100,1500,2800",
    });
    assert.deepEqual(result, { result: 14_100 });
  });
});
