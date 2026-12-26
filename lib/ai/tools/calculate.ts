import { tool } from "ai";
import { z } from "zod";
import { normaliseCalculateInput } from "@/lib/compute/normalise";
import {
  assertSize,
  flagRows,
  groupSum,
  matchRows,
  percentChange,
  ratio,
  sum,
  variance,
} from "@/lib/compute/ops";

// The calculator. Use it for any sum, change, ratio, variance, grouping or match across rows, instead of
// working the numbers out yourself. It returns the exact figure; the model does not do the arithmetic.
//
// The input is read as the agent writes it: numbers may be text, lists may be JSON or comma-separated
// text. Anything that still cannot be read is reported with the operation and the field to correct.

export const calculateTool = tool({
  description:
    'Do exact arithmetic on figures. Give an op and its figures: {op: "sum", values: [numbers]}; {op: "percentChange", from, to}; {op: "ratio", numerator, denominator}; {op: "variance", actual, expected}; {op: "groupSum", rows: [{key, amount}]} for totals per key; {op: "flag", rows, direction: "above" or "below", threshold}; {op: "match", left: rows, right: rows, tolerance}. Numbers can be written as text and lists as text. You must use this for every figure you report, including simple totals and percentage changes. Never state a computed number without calling it first.',
  execute: (raw) => {
    const read = normaliseCalculateInput(raw);
    if ("error" in read) {
      throw new Error(read.error);
    }
    const { input } = read;
    switch (input.op) {
      case "sum":
        assertSize(input.values.length);
        return { result: sum(input.values) };
      case "percentChange":
        return { result: percentChange(input.from, input.to) };
      case "ratio":
        return { result: ratio(input.numerator, input.denominator) };
      case "variance":
        return { result: variance(input.actual, input.expected) };
      case "groupSum":
        assertSize(input.rows.length);
        return { result: groupSum(input.rows) };
      case "flag":
        assertSize(input.rows.length);
        return {
          result: flagRows(input.rows, input.direction, input.threshold),
        };
      case "match":
        assertSize(input.left.length + input.right.length);
        return { result: matchRows(input.left, input.right, input.tolerance) };
      default:
        throw new Error("Unknown operation.");
    }
  },
  // Any object is accepted here; the reader above checks it and explains what to correct.
  inputSchema: z.record(z.string(), z.unknown()),
});
