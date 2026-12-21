import { z } from "zod";
import { MAX_ROWS } from "@/lib/compute/ops";

// The calculator's input, after it has been read. The agent's input is read by normaliseCalculateInput
// first, so this schema only sees clean numbers and rows. Pure, so it is tested.

const row = z.object({ amount: z.number(), key: z.string().min(1).max(200) });

export const calculateInput = z.discriminatedUnion("op", [
  z.object({ op: z.literal("sum"), values: z.array(z.number()).max(MAX_ROWS) }),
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
  z.object({ op: z.literal("groupSum"), rows: z.array(row).max(MAX_ROWS) }),
  z.object({
    direction: z.enum(["above", "below"]),
    op: z.literal("flag"),
    rows: z.array(row).max(MAX_ROWS),
    threshold: z.number(),
  }),
  z.object({
    left: z.array(row).max(MAX_ROWS),
    op: z.literal("match"),
    right: z.array(row).max(MAX_ROWS),
    tolerance: z.number().min(0),
  }),
]);

export type CalculateInput = z.infer<typeof calculateInput>;
