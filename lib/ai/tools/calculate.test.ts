import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTool } from "@/lib/ai/tools/calculate";

type Runner = {
  execute: (input: unknown) => Promise<{ result: unknown }>;
  inputSchema: { safeParse: (value: unknown) => { success: boolean } };
};
const tool = calculateTool as unknown as Runner;

describe("calculate tool", () => {
  it("returns exact results for each operation", async () => {
    assert.deepEqual(
      await tool.execute({ from: 200, op: "percentChange", to: 300 }),
      { result: 50 }
    );
    assert.deepEqual(
      await tool.execute({ denominator: 0, numerator: 3, op: "ratio" }),
      { result: null }
    );
    assert.deepEqual(await tool.execute({ op: "sum", values: [0.1, 0.2] }), {
      result: 0.3,
    });
  });

  it("refuses an unknown operation or a list over the size limit when it runs", () => {
    assert.throws(
      () => tool.execute({ op: "guess", values: [1] }),
      /Unknown op "guess"/
    );
    const huge = Array.from({ length: 5001 }, () => 1);
    assert.throws(
      () => tool.execute({ op: "sum", values: huge }),
      /Too many rows/
    );
  });
});
