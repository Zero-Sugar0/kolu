// What kind of text an audit row's detail holds, so it can be shown the right way: JSON as a
// formatted block, Markdown as rendered Markdown, anything else as plain text. Pure, so tested.

export type DetailKind =
  | { kind: "json"; text: string }
  | { kind: "markdown"; text: string }
  | { kind: "text"; text: string };

// Markdown markers that only Markdown writes: headings, fences, tables, list items, emphasis.
const MARKDOWN =
  /^(#{1,6}\s|```|\|.*\|$|[-*+]\s|\d+\.\s|>\s)|\*\*[^*]+\*\*|`[^`]+`/m;

export function detailKind(detail: string): DetailKind {
  const trimmed = detail.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return {
        kind: "json",
        text: JSON.stringify(JSON.parse(trimmed), null, 2),
      };
    } catch {
      // Not JSON after all: fall through.
    }
  }
  if (MARKDOWN.test(trimmed)) {
    return { kind: "markdown", text: trimmed };
  }
  return { kind: "text", text: trimmed };
}
