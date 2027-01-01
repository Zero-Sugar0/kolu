import {
  type MarkdownNode,
  parseMarkdown,
} from "@/lib/channels/parse-markdown";

// Turns markdown into the same block list the document tools already draw.

function textOf(node: MarkdownNode): string {
  if (node.type === "text" || node.type === "inlineCode") {
    return node.value ?? "";
  }
  if (node.type === "strong") {
    return `**${(node.children ?? []).map(textOf).join("")}**`;
  }
  if (node.type === "emphasis") {
    return `*${(node.children ?? []).map(textOf).join("")}*`;
  }
  if (node.type === "link") {
    return `[${(node.children ?? []).map(textOf).join("")}](${node.url ?? ""})`;
  }
  if (node.type === "break") {
    return "\n";
  }
  return (node.children ?? []).map(textOf).join("");
}

function listItems(node: MarkdownNode, indent = ""): string[] {
  const items: string[] = [];
  for (const child of node.children ?? []) {
    if (child.type !== "listItem") {
      continue;
    }
    const parts: string[] = [];
    for (const inner of child.children ?? []) {
      if (inner.type === "list") {
        items.push(...listItems(inner, `${indent}  `));
      } else {
        parts.push(textOf(inner));
      }
    }
    const line = parts.join(" ").trim();
    if (line) {
      items.unshift(`${indent}${line}`);
    }
  }
  return items;
}

function tableBlock(node: MarkdownNode): Record<string, unknown> | null {
  const rows = (node.children ?? []).filter(
    (child) => child.type === "tableRow"
  );
  if (rows.length === 0) {
    return null;
  }
  const cells = (row: MarkdownNode) =>
    (row.children ?? []).map((cell) => textOf(cell).trim());
  const [header, ...body] = rows;
  const columns = cells(header).map((label) => ({ label: label || " " }));
  return {
    columns,
    kind: "table",
    rows: body.map((row) => {
      const values = cells(row);
      while (values.length < columns.length) {
        values.push("");
      }
      return values.slice(0, columns.length);
    }),
  };
}

export function markdownToBlocks(markdown: string): unknown[] {
  const root = parseMarkdown(markdown);
  const blocks: unknown[] = [];
  for (const node of root.children) {
    if (node.type === "heading") {
      const depth = Math.min(3, Math.max(1, Number(node.depth ?? 2)));
      blocks.push({
        kind: "heading",
        level: depth,
        text: textOf(node),
      });
      continue;
    }
    if (node.type === "paragraph") {
      const image = (node.children ?? []).find(
        (child) => child.type === "image"
      );
      if (image?.url) {
        blocks.push({
          alt: image.alt ?? "",
          kind: "image",
          src: image.url,
        });
        continue;
      }
      const text = textOf(node).trim();
      if (text) {
        blocks.push({ kind: "paragraph", text });
      }
      continue;
    }
    if (node.type === "list") {
      const items = listItems(node);
      if (items.length > 0) {
        blocks.push({
          items,
          kind: "bullets",
          ordered: node.ordered === true,
        });
      }
      continue;
    }
    if (node.type === "table") {
      const table = tableBlock(node);
      if (table) {
        blocks.push(table);
      }
      continue;
    }
    if (node.type === "blockquote") {
      const text = (node.children ?? []).map(textOf).join("\n").trim();
      if (text) {
        blocks.push({ kind: "callout", text, tone: "info" });
      }
      continue;
    }
    if (node.type === "code") {
      const text = (node.value ?? "").trim();
      if (text) {
        blocks.push({ kind: "code", text });
      }
      continue;
    }
    if (node.type === "thematicBreak") {
      blocks.push({ kind: "divider" });
      continue;
    }
    if (node.type === "image" && node.url) {
      blocks.push({ alt: node.alt ?? "", kind: "image", src: node.url });
    }
  }
  return blocks;
}
