import { tool } from "ai";
import { z } from "zod";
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

const row = z.object({ amount: z.number(), key: z.string().min(1).max(200) });

export const calculateTool = tool({
  description:
    "Do exact arithmetic on figures: sums, percentage change, ratios, variances, totals per key, flagging rows over or under a threshold, and matching two lists of payments or invoices by key. Use this for every calculation across rows instead of your own arithmetic.",
  execute: (input) => {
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
        throw new Error("Unknown operation");
    }
  },
  inputSchema: z.discriminatedUnion("op", [
    z.object({ op: z.literal("sum"), values: z.array(z.number()).max(5000) }),
    z.object({
      from: z.number(),
      op: z.literal("percentChange"),
      to: z.number(),
    }),
    z.object({
      denominator: z.number(),
      numerator: z.number(),
      op: z.literal("ratio"),
    }),
    z.object({
      actual: z.number(),
      expected: z.number(),
      op: z.literal("variance"),
    }),
    z.object({ op: z.literal("groupSum"), rows: z.array(row).max(5000) }),
    z.object({
      direction: z.enum(["above", "below"]),
      op: z.literal("flag"),
      rows: z.array(row).max(5000),
      threshold: z.number(),
    }),
    z.object({
      left: z.array(row).max(5000),
      op: z.literal("match"),
      right: z.array(row).max(5000),
      tolerance: z.number().min(0),
    }),
  ]),
});
