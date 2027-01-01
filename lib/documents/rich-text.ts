// Inline rich text for document blocks. Markers stay in the stored text;
// renderers turn them into bold, italic, and links.

export type RichRun = {
  bold?: boolean;
  href?: string;
  italic?: boolean;
  text: string;
};

const TOKEN =
  /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|\[[^\]]+\]\([^)]+\))/g;

export function parseRichText(value: string): RichRun[] {
  const runs: RichRun[] = [];
  let last = 0;
  for (const match of value.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) {
      runs.push({ text: value.slice(last, index) });
    }
    const [token] = match;
    if (token.startsWith("**") || token.startsWith("__")) {
      runs.push({ bold: true, text: token.slice(2, -2) });
    } else if (token.startsWith("*") || token.startsWith("_")) {
      runs.push({ italic: true, text: token.slice(1, -1) });
    } else {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        runs.push({ href: link[2], text: link[1] });
      } else {
        runs.push({ text: token });
      }
    }
    last = index + token.length;
  }
  if (last < value.length) {
    runs.push({ text: value.slice(last) });
  }
  return runs.length > 0 ? runs : [{ text: value }];
}

export function plainFromRich(value: string): string {
  return parseRichText(value)
    .map((run) => run.text)
    .join("");
}
