import {
  type MarkdownNode,
  type MarkdownRoot,
  parseMarkdown,
} from "@/lib/channels/parse-markdown";

// Parser-based Markdown to Telegram HTML. Chat SDK's parseMarkdown is the
// remark/mdast stack (remark-parse + GFM). Telegram HTML only allows a small
// tag set, so headings become bold, lists become bullet lines, and tables
// become a preformatted block.

export const TELEGRAM_HTML_LIMIT = 3800;
export const TELEGRAM_CAPTION_LIMIT = 1024;
export const TELEGRAM_MESSAGE_LIMIT = 4096;

const ALLOWED_LINK = /^(https?:|tg:|mailto:)/i;

type MdNode = MarkdownRoot | MarkdownNode;

export function escapeTelegramHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function telegramHtml(markdown: string): string {
  return renderRoot(parseMarkdown(markdown)).trim();
}

export function telegramPlainText(markdown: string): string {
  return stripTelegramHtml(telegramHtml(markdown));
}

export function stripTelegramHtml(html: string): string {
  return html
    .replace(/<a href="[^"]*">/gi, "")
    .replace(/<\/a>/gi, "")
    .replace(/<\/?(?:b|strong|i|em|s|strike|del|code|pre|blockquote)>/gi, "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"');
}

export function splitTelegramHtml(
  html: string,
  limit = TELEGRAM_HTML_LIMIT
): string[] {
  if (html.length <= limit) {
    return html ? [html] : [];
  }
  const blocks = splitHtmlBlocks(html);
  const parts: string[] = [];
  let current = "";
  for (const block of blocks) {
    const next = current ? `${current}\n\n${block}` : block;
    if (next.length <= limit) {
      current = next;
      continue;
    }
    if (current) {
      parts.push(current);
    }
    if (block.length <= limit) {
      current = block;
      continue;
    }
    const pieces = splitOversizedBlock(block, limit);
    const last = pieces.pop();
    parts.push(...pieces);
    current = last ?? "";
  }
  if (current) {
    parts.push(current);
  }
  return parts;
}

export function truncateTelegramHtml(html: string, limit: number): string {
  if (html.length <= limit) {
    return html;
  }
  let budget = Math.max(1, limit - 1);
  while (budget > 0) {
    let cut = html.slice(0, budget);
    const lastOpen = cut.lastIndexOf("<");
    const lastClose = cut.lastIndexOf(">");
    if (lastOpen > lastClose) {
      cut = cut.slice(0, lastOpen);
    }
    const closed = closeOpenTags(cut);
    const withEllipsis = `${closed}…`;
    if (withEllipsis.length <= limit) {
      return withEllipsis;
    }
    if (closed.length <= limit) {
      return closed;
    }
    budget -= 1;
  }
  return "…";
}

export function truncateNoticeMarkdown(
  markdown: string,
  limit: number
): string {
  const text = markdown.trim();
  if (text.length <= limit) {
    return text;
  }
  const sliced = text.slice(0, limit);
  const breakAt = Math.max(
    sliced.lastIndexOf("\n\n"),
    sliced.lastIndexOf("\n"),
    sliced.lastIndexOf(" ")
  );
  const safe = (
    breakAt > limit * 0.6 ? sliced.slice(0, breakAt) : sliced
  ).trim();
  return safe || sliced;
}

function renderRoot(root: MarkdownRoot): string {
  return root.children
    .map((child) => renderBlock(child))
    .filter((part) => part.length > 0)
    .join("\n\n");
}

function renderBlock(node: MdNode, indent = 0): string {
  switch (node.type) {
    case "paragraph":
      return renderInlineChildren(node);
    case "heading":
      return `<b>${renderInlineChildren(node)}</b>`;
    case "blockquote":
      return `<blockquote>${(node.children ?? [])
        .map((child) => renderBlock(child, indent))
        .filter(Boolean)
        .join("\n")}</blockquote>`;
    case "code":
      return `<pre>${escapeTelegramHtml(node.value ?? "")}</pre>`;
    case "list":
      return renderList(node, indent);
    case "table":
      return renderTable(node);
    case "thematicBreak":
      return "—";
    case "html":
      return escapeTelegramHtml(node.value ?? "");
    default:
      if ("children" in node && Array.isArray(node.children)) {
        return renderInlineChildren(node);
      }
      if ("value" in node && typeof node.value === "string") {
        return escapeTelegramHtml(node.value);
      }
      return "";
  }
}

function renderList(node: MarkdownNode, indent: number): string {
  const pad = "  ".repeat(indent);
  return (node.children ?? [])
    .map((item, index) => {
      const marker = node.ordered ? `${(node.start ?? 1) + index}.` : "•";
      const body = (item.children ?? [])
        .map((child) =>
          child.type === "list"
            ? `\n${renderList(child, indent + 1)}`
            : renderBlock(child, indent + 1)
        )
        .filter(Boolean)
        .join("\n");
      const [first, ...rest] = body.split("\n");
      const head = `${pad}${marker} ${first ?? ""}`.trimEnd();
      if (rest.length === 0) {
        return head;
      }
      return [
        head,
        ...rest.map((line) =>
          line.startsWith(pad) ? line : `${pad}  ${line}`
        ),
      ].join("\n");
    })
    .join("\n");
}

function renderTable(node: MarkdownNode): string {
  const rows = (node.children ?? []).map((row) =>
    (row.children ?? []).map((cell) => plainCell(cell))
  );
  if (rows.length === 0) {
    return "";
  }
  const widths = columnWidths(rows);
  const lines = rows.map((row) =>
    row
      .map((cell, index) => cell.padEnd(widths[index] ?? cell.length, " "))
      .join(" | ")
      .trimEnd()
  );
  return `<pre>${escapeTelegramHtml(lines.join("\n"))}</pre>`;
}

function columnWidths(rows: string[][]): number[] {
  const widths: number[] = [];
  for (const row of rows) {
    for (const [index, cell] of row.entries()) {
      widths[index] = Math.max(widths[index] ?? 0, cell.length);
    }
  }
  return widths;
}

function plainCell(cell: MarkdownNode): string {
  return (cell.children ?? [])
    .map((child) => {
      if (child.type === "text" || child.type === "inlineCode") {
        return child.value ?? "";
      }
      if (child.children) {
        return child.children.map((nested) => nested.value ?? "").join("");
      }
      return "";
    })
    .join("");
}

function renderInlineChildren(node: { children?: MarkdownNode[] }): string {
  return (node.children ?? []).map((child) => renderInline(child)).join("");
}

function renderInline(node: MarkdownNode): string {
  switch (node.type) {
    case "text":
      return escapeTelegramHtml(node.value ?? "");
    case "strong":
      return `<b>${renderInlineChildren(node)}</b>`;
    case "emphasis":
      return `<i>${renderInlineChildren(node)}</i>`;
    case "delete":
      return `<s>${renderInlineChildren(node)}</s>`;
    case "inlineCode":
      return `<code>${escapeTelegramHtml(node.value ?? "")}</code>`;
    case "break":
      return "\n";
    case "link":
      return renderLink(node);
    case "image":
      return node.alt ? escapeTelegramHtml(node.alt) : "";
    case "html":
      return escapeTelegramHtml(node.value ?? "");
    default:
      if ("children" in node && Array.isArray(node.children)) {
        return renderInlineChildren(node);
      }
      if ("value" in node && typeof node.value === "string") {
        return escapeTelegramHtml(node.value);
      }
      return "";
  }
}

function renderLink(node: MarkdownNode): string {
  const url = node.url ?? "";
  const label = renderInlineChildren(node) || escapeTelegramHtml(url);
  if (!ALLOWED_LINK.test(url)) {
    return label;
  }
  return `<a href="${escapeTelegramHtml(url)}">${label}</a>`;
}

function splitHtmlBlocks(html: string): string[] {
  return html.split(/\n{2,}/).filter((block) => block.length > 0);
}

function splitOversizedBlock(block: string, limit: number): string[] {
  const lines = block.split("\n");
  const parts: string[] = [];
  let current = "";
  for (const line of lines) {
    const next = current ? `${current}\n${line}` : line;
    if (next.length <= limit) {
      current = next;
      continue;
    }
    if (current) {
      parts.push(closeOpenTags(current));
    }
    if (line.length <= limit) {
      current = reopenTags(current, line);
      continue;
    }
    const chunks = splitLongLine(line, limit);
    parts.push(...chunks.slice(0, -1).map((chunk) => closeOpenTags(chunk)));
    current = chunks.at(-1) ?? "";
  }
  if (current) {
    parts.push(current);
  }
  return parts;
}

function splitLongLine(line: string, limit: number): string[] {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > limit) {
    let cut = rest.lastIndexOf(" ", limit);
    if (cut < limit * 0.5) {
      cut = limit;
    }
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) {
    parts.push(rest);
  }
  return parts;
}

function closeOpenTags(html: string): string {
  const stack: string[] = [];
  const tokens = html.matchAll(
    /<\/?(b|i|s|code|pre|blockquote|a)(?:\s[^>]*)?>/gi
  );
  for (const match of tokens) {
    const tag = match[1]?.toLowerCase();
    if (!tag) {
      continue;
    }
    if (match[0].startsWith("</")) {
      const index = stack.lastIndexOf(tag);
      if (index >= 0) {
        stack.splice(index, 1);
      }
      continue;
    }
    stack.push(tag);
  }
  return `${html}${stack
    .reverse()
    .map((tag) => `</${tag}>`)
    .join("")}`;
}

function reopenTags(previous: string, next: string): string {
  const closed = closeOpenTags(previous);
  const opened = closed.slice(previous.length);
  const reopen = opened.replaceAll("</", "<").split(/(?=<)/).reverse().join("");
  return `${reopen}${next}`;
}
