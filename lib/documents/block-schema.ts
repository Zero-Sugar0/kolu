import { z } from "zod";
import { LIMITS } from "@/lib/documents/model";

// The blocks a document can contain. This mirrors the document model, so anything accepted here
// can be drawn. Pure, so the rules are tested.

const text = z.string().min(1).max(LIMITS.textChars);
const align = z.enum(["left", "center", "right"]).optional();

export const blockSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("heading"),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    text,
  }),
  z.object({ kind: z.literal("paragraph"), text }),
  z.object({
    items: z.array(text).min(1).max(100),
    kind: z.literal("bullets"),
  }),
  z.object({
    caption: z.string().max(200).optional(),
    columns: z
      .array(z.object({ align, label: z.string().min(1).max(80) }))
      .min(1)
      .max(LIMITS.columns),
    kind: z.literal("table"),
    rows: z.array(z.array(z.string().max(LIMITS.cellChars))).max(LIMITS.rows),
  }),
  z.object({
    chart: z.enum(["bar", "line", "donut"]),
    kind: z.literal("chart"),
    points: z
      .array(z.object({ label: z.string().max(80), value: z.number() }))
      .min(1)
      .max(LIMITS.points),
    title: z.string().min(1).max(160),
    unit: z.string().max(12).optional(),
  }),
  z.object({
    kind: z.literal("callout"),
    text,
    tone: z.enum(["info", "warning", "success"]),
  }),
  z.object({
    items: z
      .array(
        z.object({ label: z.string().max(80), value: z.string().max(400) })
      )
      .min(1)
      .max(40),
    kind: z.literal("keyValues"),
  }),
  z.object({
    items: z
      .array(
        z.object({
          label: z.string().max(80),
          strong: z.boolean().optional(),
          value: z.string().max(80),
        })
      )
      .min(1)
      .max(20),
    kind: z.literal("totals"),
  }),
  z.object({
    kind: z.literal("signature"),
    name: z.string().min(1).max(120),
    title: z.string().max(120).optional(),
  }),
  z.object({ kind: z.literal("pageBreak") }),
  z.object({
    alt: z.string().max(200),
    kind: z.literal("image"),
    src: z.string().max(4000),
    width: z.enum(["half", "full"]).optional(),
  }),
]);

export const BLOCK_KINDS = [
  "heading",
  "paragraph",
  "bullets",
  "table",
  "chart",
  "callout",
  "keyValues",
  "totals",
  "signature",
  "pageBreak",
  "image",
] as const;

// Reads the agent's blocks. Two common slips are fixed rather than refused: a footer written as
// a block becomes the document's footer, and a table's title becomes its caption. Anything else
// is refused with a message naming the block, so the agent can correct it and try again.
export function parseAgentBlocks(
  raw: readonly unknown[],
  footer: string | undefined
): {
  blocks: z.infer<typeof blockSchema>[];
  footer?: string;
  errors: string[];
} {
  const blocks: z.infer<typeof blockSchema>[] = [];
  const errors: string[] = [];
  let footerText = footer;
  raw.forEach((item, index) => {
    const where = `Block ${index + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${where} must be an object with a kind.`);
      return;
    }
    const candidate = { ...(item as Record<string, unknown>) };
    if (candidate.kind === "footer") {
      if (typeof candidate.text === "string" && candidate.text.trim()) {
        footerText = footerText ?? candidate.text;
      }
      return;
    }
    // A table's title is its caption. The title is taken out of the block, so it is not refused.
    const { title: tableTitle, ...withoutTitle } = candidate;
    const normalised =
      candidate.kind === "table" &&
      tableTitle !== undefined &&
      candidate.caption === undefined
        ? { ...withoutTitle, caption: tableTitle }
        : candidate;
    const parsed = blockSchema.safeParse(normalised);
    if (!parsed.success) {
      const [issue] = parsed.error.issues;
      const kind =
        typeof candidate.kind === "string" ? candidate.kind : "unknown";
      const reason = issue?.path.length
        ? `${issue.path.join(".")}: ${issue.message}`
        : (issue?.message ?? "is not valid");
      errors.push(
        kind === "unknown" || !(BLOCK_KINDS as readonly string[]).includes(kind)
          ? `${where} has kind "${kind}". Use one of: ${BLOCK_KINDS.join(", ")}. The footer is set with the footer field.`
          : `${where} (${kind}) ${reason}`
      );
      return;
    }
    blocks.push(parsed.data);
  });
  return { blocks, errors, footer: footerText };
}
