// Looks a report can be shown in. The agent picks one with a `theme:` line in a
// front-matter block at the top of the report. The panel and the downloads use it.
export type ReportTheme = {
  name: string;
  label: string;
  accent: string;
  accentSoft: string;
  text: string;
  muted: string;
  border: string;
  surface: string;
};

export const REPORT_THEMES: Record<string, ReportTheme> = {
  forest: {
    accent: "#3f6b2f",
    accentSoft: "#eef5ea",
    border: "#d4e3cb",
    label: "Forest green, for sustainability and growth reports",
    muted: "#5d6e55",
    name: "forest",
    surface: "#ffffff",
    text: "#1f2a1b",
  },
  navy: {
    accent: "#1e3a5f",
    accentSoft: "#e8eef6",
    border: "#d5dde8",
    label: "Navy, for finance and formal reports",
    muted: "#5b6b82",
    name: "navy",
    surface: "#ffffff",
    text: "#1b2536",
  },
  slate: {
    accent: "#334155",
    accentSoft: "#f1f5f9",
    border: "#dbe2ea",
    label: "Slate, for plain, neutral documents",
    muted: "#64748b",
    name: "slate",
    surface: "#ffffff",
    text: "#0f172a",
  },
  teal: {
    accent: "#0f766e",
    accentSoft: "#e6f4f2",
    border: "#cde5e1",
    label: "Teal, for product and operations updates",
    muted: "#5a6f6b",
    name: "teal",
    surface: "#ffffff",
    text: "#17302c",
  },
};

export const DEFAULT_REPORT_THEME = "navy";

// Reads an optional front-matter block such as "---\ntheme: teal\n---".
// Returns the theme and the report text without that block.
export function parseReportTheme(content: string): {
  body: string;
  theme: ReportTheme;
} {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(content);
  if (!match) {
    // While the block is still streaming, hide it rather than show its lines.
    const partial =
      /^---\r?\n[\s\S]*$/.test(content) && !content.includes("\n---", 4);
    return {
      body: partial ? "" : content,
      theme: REPORT_THEMES[DEFAULT_REPORT_THEME],
    };
  }
  const named = /^\s*theme\s*:\s*([a-z]+)\s*$/im.exec(match[1])?.[1];
  const theme =
    (named && REPORT_THEMES[named]) || REPORT_THEMES[DEFAULT_REPORT_THEME];
  return { body: content.slice(match[0].length), theme };
}

// The CSS variables a report reads, so the panel and the downloads match.
export function themeVariables(theme: ReportTheme): Record<string, string> {
  return {
    "--report-accent": theme.accent,
    "--report-accent-soft": theme.accentSoft,
    "--report-border": theme.border,
    "--report-muted": theme.muted,
    "--report-surface": theme.surface,
    "--report-text": theme.text,
  };
}

// Styles for a report, scoped under a root selector. The panel scopes them to its
// own element; a download scopes them to the document's main element.
export function reportRules(theme: ReportTheme, root: string): string {
  const r = (selector: string) =>
    selector
      .split(",")
      .map((part) => `${root} ${part.trim()}`)
      .join(", ");
  return `
${r("h1")} { color: ${theme.accent}; font-size: 30px; line-height: 1.2; margin: 0 0 8px;
  padding-bottom: 14px; border-bottom: 3px solid ${theme.accent}; }
${r("h2")} { color: ${theme.accent}; font-size: 20px; margin: 32px 0 10px;
  padding-bottom: 6px; border-bottom: 1px solid ${theme.border}; }
${r("h3")} { color: ${theme.text}; font-size: 16px; margin: 22px 0 6px; }
${r("a")} { color: ${theme.accent}; }
${r("blockquote")} { margin: 16px 0; padding: 12px 16px; background: ${theme.accentSoft};
  border-left: 4px solid ${theme.accent}; border-radius: 6px; color: ${theme.text}; }
${r("table")} { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
${r("th")} { background: ${theme.accent}; color: #ffffff; text-align: left; font-weight: 600;
  padding: 8px 10px; }
${r("td")} { border-bottom: 1px solid ${theme.border}; padding: 8px 10px; vertical-align: top; }
${r("tr:nth-child(even) td")} { background: ${theme.accentSoft}; }
${r(":not(pre) > code")} { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace;
  background: ${theme.accentSoft}; padding: 1px 5px; border-radius: 4px; }
${r("pre")} { background: #0f172a; color: #e2e8f0; padding: 14px 16px; border-radius: 8px;
  overflow: auto; font-size: 13px; }
${r("hr")} { border: 0; border-top: 1px solid ${theme.border}; margin: 28px 0; }
${r("img, svg")} { max-width: 100%; height: auto; }`;
}

// A complete download or print stylesheet: the base page plus the report rules.
export function reportCss(theme: ReportTheme): string {
  return `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; background: #ffffff; color: ${theme.text};
  font: 15px/1.6 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
main.report { max-width: 780px; margin: 0 auto; padding: 48px 40px; }
${reportRules(theme, "main.report")}
@media print {
  main.report { padding: 0; max-width: none; }
  h2, h3, table, blockquote, pre { page-break-inside: avoid; }
  a { color: inherit; text-decoration: none; }
}`;
}

// The title of a report: its first heading, or a plain fallback.
export function reportTitle(body: string): string {
  const heading = /^#\s+(.+)$/m.exec(body)?.[1]?.trim();
  return heading ? heading.replace(/[*_`]/g, "") : "Report";
}

// A complete, self-contained HTML document for the rendered report body.
export function reportDocument(
  bodyHtml: string,
  theme: ReportTheme,
  title: string
): string {
  const safeTitle = title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>${reportCss(theme)}</style>
</head>
<body>
<main class="report">${bodyHtml}</main>
</body>
</html>`;
}

// A safe file name from the report title.
export function reportFileName(title: string, extension: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "report"}.${extension}`;
}
