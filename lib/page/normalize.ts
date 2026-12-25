// Turns what the agent sends into a valid page. Agents make predictable mistakes
// (sections sent as text, a "chart" kind, an empty link), so this repairs what it can,
// leaves out only the sections it cannot read, and says what it left out.
import { type PageData, type PageSection, pageSectionSchema } from "./schema";

type Raw = Record<string, unknown>;

function sectionList(value: unknown): unknown[] | null {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

function cleanAction(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") {
    return raw;
  }
  const { href, prompt, ...rest } = raw as Raw;
  // An empty link is no link. A link wins over a prompt when both are sent.
  const link =
    typeof href === "string" && href.trim() !== "" ? href : undefined;
  return { ...rest, href: link, prompt: link ? undefined : prompt };
}

function asCell(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

function cleanTable(section: Raw): Raw {
  const columns = Array.isArray(section.columns)
    ? section.columns.map((column) => asCell(column).slice(0, 60))
    : section.columns;
  const width = Array.isArray(columns) ? columns.length : 0;
  const rows = Array.isArray(section.rows)
    ? section.rows.map((row) => {
        const cells = Array.isArray(row) ? row.map(asCell) : [asCell(row)];
        if (width <= 0) {
          return cells;
        }
        return Array.from({ length: width }, (_, index) =>
          (cells[index] ?? "").slice(0, 200)
        );
      })
    : section.rows;
  return { ...section, columns, rows };
}

export function sanitizePageId(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return;
  }
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return cleaned.length > 0 ? cleaned : undefined;
}

function cleanSection(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") {
    return raw;
  }
  const section: Raw = { ...(raw as Raw) };
  if (section.kind === "chart") {
    const points = Array.isArray(section.points) ? section.points : [];
    return section.chartType === "pie"
      ? {
          kind: "pie",
          slices: points,
          title: section.title ?? "",
          tone: section.tone,
        }
      : {
          bars: points,
          kind: "bar",
          title: section.title ?? "",
          tone: section.tone,
          unit: section.unit,
        };
  }
  if (
    (section.kind === "table" ||
      section.kind === "bar" ||
      section.kind === "pie") &&
    section.title === undefined
  ) {
    section.title = typeof section.heading === "string" ? section.heading : "";
  }
  if (section.kind === "buttons" && Array.isArray(section.actions)) {
    section.actions = section.actions.map(cleanAction);
  }
  if (section.kind === "table") {
    return cleanTable(section);
  }
  return section;
}

export function normalizePage(raw: unknown): {
  notes: string[];
  page: PageData;
} {
  const input: Raw = raw && typeof raw === "object" ? (raw as Raw) : {};
  const items = sectionList(input.sections);
  if (!items) {
    throw new Error(
      "sections must be a JSON array of section objects, not plain text."
    );
  }

  const notes: string[] = [];
  const sections: PageSection[] = [];
  items.forEach((item, index) => {
    const parsed = pageSectionSchema.safeParse(cleanSection(item));
    if (parsed.success) {
      sections.push(parsed.data);
    } else {
      const reason =
        parsed.error.issues[0]?.message ?? "it does not match a section type";
      notes.push(`Section ${index + 1} was left out: ${reason}.`);
    }
  });

  if (sections.length === 0) {
    throw new Error(
      `No section could be shown. ${notes.join(" ")} Use text, stats, table, bar, pie, callout or buttons sections.`
    );
  }

  const title =
    typeof input.title === "string" && input.title.trim() !== ""
      ? input.title.trim().slice(0, 120)
      : "Page";
  const intro =
    typeof input.intro === "string" ? input.intro.slice(0, 800) : undefined;

  return {
    notes,
    page: {
      id: sanitizePageId(input.id) ?? crypto.randomUUID().slice(0, 8),
      intro,
      sections,
      title,
    },
  };
}
