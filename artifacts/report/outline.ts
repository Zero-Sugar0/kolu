// Structure read from a report's Markdown: its contents, its key message and anchor ids.
// Pure, so the rules are tested without the browser.

export type ReportSection = { id: string; text: string };

// A plain text slug, safe for an element id. Keeps letters, numbers and dashes.
export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "section";
}

// The ## sections of a report, in order. Headings inside fenced code are ignored, and
// repeated headings get a numbered id so every anchor is unique.
export function reportOutline(body: string): ReportSection[] {
  const sections: ReportSection[] = [];
  const seen = new Map<string, number>();
  let inFence = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }
    const match = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match || /^###/.test(line)) {
      continue;
    }
    const text = match[1].replace(/[*_`]/g, "").trim();
    const base = slugify(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    sections.push({ id: count === 0 ? base : `${base}-${count + 1}`, text });
  }
  return sections;
}

// The key message: the first blockquote of the report, without its markers.
export function reportKeyMessage(body: string): string | null {
  const lines: string[] = [];
  let started = false;
  for (const line of body.split(/\r?\n/)) {
    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      started = true;
      lines.push(quote[1]);
    } else if (started) {
      break;
    }
  }
  const text = lines
    .join(" ")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 0 ? text : null;
}

// Escapes text for HTML.
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// The contents list placed under the title in a download. Empty when there is nothing to list.
export function tocHtml(sections: ReportSection[]): string {
  if (sections.length < 2) {
    return "";
  }
  const items = sections
    .map(
      (section) =>
        `<li><a href="#${escapeHtml(section.id)}">${escapeHtml(section.text)}</a></li>`
    )
    .join("");
  return `<nav class="report-toc" aria-label="Contents"><p class="report-toc-title">Contents</p><ol>${items}</ol></nav>`;
}
