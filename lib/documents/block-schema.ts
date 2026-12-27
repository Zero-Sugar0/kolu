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
    // Inline rows, or a source: a CSV file in the sandbox that holds the rows.
    rows: z.array(z.array(z.string().max(LIMITS.cellChars))).optional(),
    source: z
      .object({
        from: z.number().int().min(1).optional(),
        header: z.boolean().optional(),
        sandboxId: z.string().min(1).max(100),
        sandboxPath: z.string().min(1).max(300),
        to: z.number().int().min(1).optional(),
      })
      .optional(),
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
// The agent sometimes writes a block as {"paragraph": "..."} or {"table": {...}}, with the kind as
// the key. Those are read as the block they describe.
const KIND_KEYS = BLOCK_KINDS as readonly string[];

// Kinds a model often writes in place of the real ones. They are mapped before validation.
const KIND_ALIASES: Record<string, string> = {
  h1: "heading",
  h2: "heading",
  h3: "heading",
  li: "bullets",
  list: "bullets",
  ol: "bullets",
  p: "paragraph",
  text: "paragraph",
  ul: "bullets",
};

export function normaliseBlockShape(item: unknown): unknown {
  // A plain string is a paragraph.
  if (typeof item === "string") {
    return { kind: "paragraph", text: item };
  }
  // A block that names its kind as "type", or has text but no kind at all, is still a block.
  if (
    item &&
    typeof item === "object" &&
    !Array.isArray(item) &&
    !("kind" in item)
  ) {
    const record = item as Record<string, unknown>;
    if (typeof record.type === "string") {
      const { type, ...rest } = record;
      const kind = KIND_ALIASES[type.toLowerCase()] ?? type;
      return normaliseBlockShape({ ...rest, kind });
    }
    if (typeof record.text === "string") {
      return { kind: "paragraph", ...record };
    }
  }
  // A known alias used as the kind is mapped to the real kind.
  if (
    item &&
    typeof item === "object" &&
    !Array.isArray(item) &&
    typeof (item as Record<string, unknown>).kind === "string" &&
    KIND_ALIASES[
      ((item as Record<string, unknown>).kind as string).toLowerCase()
    ]
  ) {
    const record = item as Record<string, unknown>;
    const kind = KIND_ALIASES[(record.kind as string).toLowerCase()];
    const heading = /^h[1-3]$/i.test(record.kind as string)
      ? { level: Number((record.kind as string)[1]) }
      : {};
    return { ...record, ...heading, kind };
  }
  if (
    !item ||
    typeof item !== "object" ||
    Array.isArray(item) ||
    "kind" in item
  ) {
    return item;
  }
  const keys = Object.keys(item);
  if (keys.length !== 1 || !KIND_KEYS.includes(keys[0])) {
    return item;
  }
  const [kind] = keys;
  const value = (item as Record<string, unknown>)[kind];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return { kind, ...(value as Record<string, unknown>) };
  }
  if (typeof value === "string") {
    return kind === "pageBreak" ? { kind } : { kind, text: value };
  }
  return { kind };
}

// Common slips in a block's fields are read as the intended field: a heading with no level is a
// second-level heading, a paragraph's text may be called content, and table columns may be plain
// names. Anything else is still refused by the schema, with a message naming the field.
// Markdown markers do not print in a PDF, so they are taken out of the text: **bold**, __bold__ and
// the # of a heading. The words stay.
export function plainText(value: string): string {
  return value
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .trim();
}

function firstText(...values: unknown[]): string | undefined {
  return values.find(
    (value): value is string => typeof value === "string" && value.trim() !== ""
  );
}

// The tones the agent names in other words, mapped to the three a callout has.
const TONE_NAMES: Record<string, "info" | "warning" | "success"> = {
  alert: "warning",
  caution: "warning",
  danger: "warning",
  done: "success",
  error: "warning",
  note: "info",
  notice: "info",
  ok: "success",
  positive: "success",
  tip: "info",
};

export function normaliseTone(tone: unknown): "info" | "warning" | "success" {
  if (tone === "info" || tone === "warning" || tone === "success") {
    return tone;
  }
  return (typeof tone === "string" && TONE_NAMES[tone.toLowerCase()]) || "info";
}

// The details of a key-value block, however the agent wrote them: a list of {label, value}, a list
// of "Label: value" strings, a map of label to value, or the list under another name.
const DETAIL_LISTS = [
  "items",
  "pairs",
  "values",
  "fields",
  "entries",
  "rows",
  "details",
];

function detailItems(
  block: Record<string, unknown>
): { label: string; value: string }[] {
  let source: unknown;
  for (const key of DETAIL_LISTS) {
    if (Array.isArray(block[key])) {
      source = block[key];
      break;
    }
  }
  if (source === undefined) {
    // A map of label to value, written directly on the block.
    source = Object.entries(block)
      .filter(([key]) => key !== "kind")
      .map(([label, value]) => ({ label, value }));
  }
  if (!Array.isArray(source)) {
    return [];
  }
  return source.flatMap((entry) => {
    if (typeof entry === "string") {
      const colon = entry.indexOf(":");
      return colon > 0
        ? [
            {
              label: entry.slice(0, colon).trim(),
              value: entry.slice(colon + 1).trim(),
            },
          ]
        : [];
    }
    if (entry && typeof entry === "object") {
      const record = entry as Record<string, unknown>;
      const label = firstText(
        record.label,
        record.name,
        record.key,
        record.title
      );
      const raw = record.value ?? record.val ?? record.text ?? record.content;
      if (label !== undefined && raw !== undefined && raw !== null) {
        return [{ label, value: String(raw) }];
      }
    }
    return [];
  });
}

export function normaliseFields(item: unknown): unknown {
  if (
    !item ||
    typeof item !== "object" ||
    Array.isArray(item) ||
    !("kind" in item)
  ) {
    return item;
  }
  const block = item as Record<string, unknown>;
  switch (block.kind) {
    case "heading":
      return {
        ...block,
        level: block.level ?? 2,
        text: plainText(
          firstText(block.text, block.title, block.heading) ??
            String(block.text ?? "")
        ),
      };
    case "paragraph":
      return {
        ...block,
        text: plainText(
          firstText(
            block.text,
            block.content,
            block.body,
            block.value,
            block.paragraph
          ) ?? String(block.text ?? "")
        ),
      };
    case "callout":
      return {
        ...block,
        text: plainText(
          firstText(
            block.text,
            block.content,
            block.body,
            block.value,
            block.paragraph
          ) ?? String(block.text ?? "")
        ),
        tone: normaliseTone(block.tone),
      };
    case "image":
      // An image without a caption is fine: its alt text is empty.
      return { ...block, alt: typeof block.alt === "string" ? block.alt : "" };
    case "keyValues":
      return { ...block, items: detailItems(block) };
    case "bullets":
      return {
        ...block,
        items: typeof block.items === "string" ? [block.items] : block.items,
      };
    case "table":
      return {
        ...block,
        columns: Array.isArray(block.columns)
          ? block.columns.map((column) =>
              typeof column === "string" ? { label: column } : column
            )
          : block.columns,
      };
    default:
      return item;
  }
}

// The blocks may arrive as a list, or as the same list written out as a JSON string.
export function readBlockList(raw: unknown): {
  error?: string;
  list: unknown[] | null;
} {
  if (Array.isArray(raw)) {
    return { list: raw };
  }
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? { list: parsed }
        : { error: "The blocks must be a list.", list: null };
    } catch {
      return { error: "The blocks are not valid JSON.", list: null };
    }
  }
  return { error: "The blocks must be a list.", list: null };
}

export function parseAgentBlocks(
  raw: unknown,
  footer: string | undefined
): {
  blocks: z.infer<typeof blockSchema>[];
  footer?: string;
  errors: string[];
} {
  const blocks: z.infer<typeof blockSchema>[] = [];
  const errors: string[] = [];
  let footerText = footer;
  const read = readBlockList(raw);
  if (!read.list) {
    return {
      blocks,
      errors: [read.error ?? "The blocks must be a list."],
      footer: footerText,
    };
  }
  read.list
    .map(normaliseBlockShape)
    .map(normaliseFields)
    .forEach((item, index) => {
      const where = `Block ${index + 1}`;
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        errors.push(
          `${where} must be an object with a kind, such as {"kind": "paragraph", "text": "..."}. It was ${item === null ? "null" : Array.isArray(item) ? "a list" : typeof item === "string" ? "a text value" : typeof item === "number" ? "a number" : "not an object"}.`
        );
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
          kind === "unknown" ||
            !(BLOCK_KINDS as readonly string[]).includes(kind)
            ? `${where} has kind "${kind}". Use one of: ${BLOCK_KINDS.join(", ")}. The footer is set with the footer field.`
            : `${where} (${kind}) ${reason}`
        );
        return;
      }
      blocks.push(parsed.data);
    });
  return { blocks, errors, footer: footerText };
}

// Repairs the blocks inside a document tool's input before it is checked: a plain string, a block with a
// type key or with only text, and the common aliases. Other fields are left as they are.
export function normaliseDocumentInput(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return input;
  }
  const record = input as Record<string, unknown>;
  if (!Array.isArray(record.blocks)) {
    return input;
  }
  return { ...record, blocks: record.blocks.map(normaliseBlockShape) };
}
