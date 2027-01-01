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
    ordered: z.boolean().optional(),
  }),
  z.object({
    caption: z.string().max(200).optional(),
    columns: z
      .array(
        z.object({
          align,
          label: z.string().min(1).max(80),
          width: z.number().positive().max(400).optional(),
        })
      )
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
  z.object({ kind: z.literal("code"), text }),
  z.object({ kind: z.literal("divider") }),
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
  "code",
  "divider",
] as const;

// Reads the agent's blocks. Two common slips are fixed rather than refused: a footer written as
// a block becomes the document's footer, and a table's title becomes its caption. Anything else
// is refused with a message naming the block, so the agent can correct it and try again.
// The agent sometimes writes a block as {"paragraph": "..."} or {"table": {...}}, with the kind as
// the key. Those are read as the block they describe.
const KIND_KEYS = BLOCK_KINDS as readonly string[];
const KIND_ALIASES: Record<string, string> = {
  body: "paragraph",
  bullet_list: "bullets",
  bullets: "bullets",
  callout: "callout",
  chart: "chart",
  code: "code",
  code_block: "code",
  details: "keyValues",
  divider: "divider",
  footer: "footer",
  h1: "heading",
  h2: "heading",
  h3: "heading",
  heading: "heading",
  hr: "divider",
  image: "image",
  img: "image",
  keyvalues: "keyValues",
  kv: "keyValues",
  list: "bullets",
  meta: "keyValues",
  note: "callout",
  numbered: "bullets",
  ordered_list: "bullets",
  p: "paragraph",
  page_break: "pageBreak",
  pagebreak: "pageBreak",
  paragraph: "paragraph",
  picture: "image",
  quote: "callout",
  separator: "divider",
  signature: "signature",
  summary: "totals",
  table: "table",
  text: "paragraph",
  tip: "callout",
  title: "heading",
  total: "totals",
  totals: "totals",
  warning: "callout",
};

const KIND_FIELDS = ["kind", "type", "block", "blockType", "element"] as const;

function canonicalKind(raw: string): string {
  const compact = raw.trim().replace(/[\s-]+/g, "_");
  const lower = compact.toLowerCase();
  if (KIND_ALIASES[lower]) {
    return KIND_ALIASES[lower];
  }
  if (lower === "keyvalues") {
    return "keyValues";
  }
  if (lower === "pagebreak") {
    return "pageBreak";
  }
  return KIND_KEYS.includes(raw) ? raw : compact;
}

function headingLevelFromAlias(raw: string): 1 | 2 | 3 | undefined {
  const lower = raw.trim().toLowerCase();
  if (lower === "h1" || lower === "title") {
    return 1;
  }
  if (lower === "h2") {
    return 2;
  }
  if (lower === "h3") {
    return 3;
  }
}

function readKindField(block: Record<string, unknown>): string | null {
  for (const field of KIND_FIELDS) {
    const value = block[field];
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }
  return null;
}

export function normaliseBlockShape(item: unknown): unknown {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return item;
  }
  const block = { ...(item as Record<string, unknown>) };
  const named = readKindField(block);
  if (named) {
    const kind = canonicalKind(named);
    const level = headingLevelFromAlias(named);
    const ordered =
      /numbered|ordered/.test(named.toLowerCase()) || block.ordered === true;
    const tone =
      named.toLowerCase() === "warning"
        ? "warning"
        : named.toLowerCase() === "tip" || named.toLowerCase() === "note"
          ? "info"
          : block.tone;
    return {
      ...block,
      kind,
      ...(level ? { level: block.level ?? level } : {}),
      ...(kind === "bullets" && ordered ? { ordered: true } : {}),
      ...(kind === "callout" && tone ? { tone } : {}),
    };
  }
  const keys = Object.keys(block);
  if (keys.length !== 1) {
    return block;
  }
  const [rawKind] = keys;
  const kind = canonicalKind(rawKind);
  if (
    !KIND_KEYS.includes(kind) &&
    kind !== "footer" &&
    kind !== "divider" &&
    kind !== "code"
  ) {
    return block;
  }
  const value = block[rawKind];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return { kind, ...(value as Record<string, unknown>) };
  }
  if (typeof value === "string") {
    return kind === "pageBreak" || kind === "divider"
      ? { kind }
      : { kind, text: value };
  }
  if (Array.isArray(value) && kind === "bullets") {
    return { items: value, kind };
  }
  return { kind };
}

// Common slips in a block's fields are read as the intended field: a heading with no level is a
// second-level heading, a paragraph's text may be called content, and table columns may be plain
// names. Anything else is still refused by the schema, with a message naming the field.
// Heading hashes are taken out. Bold, italic and links stay so the renderer can
// draw rich text.
export function plainText(value: string): string {
  return value.replace(/^#{1,6}\s+/gm, "").trim();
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
        items: Array.isArray(block.items)
          ? block.items.map((entry) =>
              typeof entry === "string"
                ? entry
                : entry && typeof entry === "object" && "text" in entry
                  ? String((entry as { text?: unknown }).text ?? "")
                  : String(entry ?? "")
            )
          : typeof block.items === "string"
            ? [block.items]
            : Array.isArray(block.list)
              ? block.list
              : block.items,
        ordered: block.ordered === true,
      };
    case "code":
      return {
        ...block,
        text:
          firstText(block.text, block.content, block.code, block.value) ??
          String(block.text ?? ""),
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

function leftoverText(block: Record<string, unknown>): string | undefined {
  return firstText(
    block.text,
    block.content,
    block.body,
    block.value,
    block.paragraph,
    block.title
  );
}

export function parseAgentBlocks(
  raw: unknown,
  footer: string | undefined
): {
  blocks: z.infer<typeof blockSchema>[];
  footer?: string;
  errors: string[];
  warnings: string[];
} {
  const blocks: z.infer<typeof blockSchema>[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  let footerText = footer;
  const read = readBlockList(raw);
  if (!read.list) {
    return {
      blocks,
      errors: [read.error ?? "The blocks must be a list."],
      footer: footerText,
      warnings,
    };
  }
  for (const [index, rawItem] of read.list.entries()) {
    const item = normaliseFields(normaliseBlockShape(rawItem));
    const where = `Block ${index + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      warnings.push(`${where} was empty or not an object, so it was dropped.`);
      continue;
    }
    const candidate = { ...(item as Record<string, unknown>) };
    if (candidate.kind === "footer") {
      const footerValue = leftoverText(candidate);
      if (footerValue) {
        footerText = footerText ?? footerValue;
      }
      continue;
    }
    if (candidate.kind === "divider" || candidate.kind === "hr") {
      blocks.push({ kind: "divider" });
      continue;
    }
    const { title: tableTitle, ...withoutTitle } = candidate;
    const normalised =
      candidate.kind === "table" &&
      tableTitle !== undefined &&
      candidate.caption === undefined
        ? { ...withoutTitle, caption: tableTitle }
        : candidate;
    const parsed = blockSchema.safeParse(normalised);
    if (parsed.success) {
      blocks.push(parsed.data);
      continue;
    }
    const kind =
      typeof candidate.kind === "string" ? candidate.kind : "unknown";
    const known = (BLOCK_KINDS as readonly string[]).includes(kind);
    const fallback = leftoverText(candidate);
    if (!known && fallback) {
      blocks.push({ kind: "paragraph", text: plainText(fallback) });
      warnings.push(
        `${where} could not be read as a known block, so its text was kept as a paragraph.`
      );
      continue;
    }
    if (known) {
      const [issue] = parsed.error.issues;
      const reason = issue?.path.length
        ? `${issue.path.join(".")}: ${issue.message}`
        : (issue?.message ?? "is not valid");
      errors.push(`${where} (${kind}) ${reason}`);
      continue;
    }
    warnings.push(`${where} was empty or invalid, so it was dropped.`);
  }
  if (blocks.length === 0 && warnings.length > 0) {
    errors.push(
      `No usable blocks were found. ${warnings.length} block${warnings.length === 1 ? " was" : "s were"} dropped.`
    );
  }
  return { blocks, errors, footer: footerText, warnings };
}

// Repairs the blocks inside a document tool's input before they are checked. Uses the same block repair
// as the validator. Other fields are left as they are.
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
