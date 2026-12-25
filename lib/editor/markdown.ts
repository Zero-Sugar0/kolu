// Document → Markdown for the text artifact. Pure (no React or DOM), so the rules are
// tested directly. Tables are written as Markdown tables, one row per line.
import {
  defaultMarkdownSerializer,
  MarkdownSerializer,
  type MarkdownSerializerState,
} from "prosemirror-markdown";
import type { Node } from "prosemirror-model";

function escapeCell(text: string) {
  return text.replaceAll("|", "\\|").replaceAll("\n", " ");
}

function serializeInline(node: Node): string {
  let text = "";
  for (let index = 0; index < node.childCount; index += 1) {
    const child = node.child(index);
    if (child.isText && child.text) {
      let piece = escapeCell(child.text);
      for (const mark of child.marks) {
        if (mark.type.name === "code") {
          piece = `\`${piece}\``;
        } else if (mark.type.name === "em") {
          piece = `*${piece}*`;
        } else if (mark.type.name === "strong") {
          piece = `**${piece}**`;
        } else if (mark.type.name === "link") {
          const href = String(mark.attrs.href ?? "");
          piece = `[${piece}](${href})`;
        }
      }
      text += piece;
    } else {
      text += serializeInline(child);
    }
  }
  return text;
}

function alignMarker(align: unknown): string {
  if (align === "center") {
    return ":---:";
  }
  if (align === "right") {
    return "---:";
  }
  if (align === "left") {
    return ":---";
  }
  return "---";
}

const markdownSerializer = new MarkdownSerializer(
  {
    ...defaultMarkdownSerializer.nodes,
    table(state: MarkdownSerializerState, node: Node) {
      const aligns: unknown[] = [];
      for (let rowIndex = 0; rowIndex < node.childCount; rowIndex += 1) {
        const row = node.child(rowIndex);
        const cells: string[] = [];
        for (let cellIndex = 0; cellIndex < row.childCount; cellIndex += 1) {
          const cell = row.child(cellIndex);
          cells.push(serializeInline(cell));
          if (rowIndex === 0) {
            aligns.push(cell.attrs.align);
          }
        }
        state.write(`| ${cells.join(" | ")} |\n`);
        if (rowIndex === 0) {
          state.write(
            `| ${aligns.map((align) => alignMarker(align)).join(" | ")} |\n`
          );
        }
      }
      state.closeBlock(node);
    },
    table_cell(state, node) {
      state.renderContent(node);
    },
    table_header(state, node) {
      state.renderContent(node);
    },
    table_row(state, node) {
      state.renderContent(node);
    },
  },
  defaultMarkdownSerializer.marks
);

export const buildContentFromDocument = (document: Node) =>
  markdownSerializer.serialize(document);
