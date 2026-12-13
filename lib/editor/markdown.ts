// Document → Markdown for the text artifact. Pure (no React or DOM), so the rules are
// tested directly. Tables are written as Markdown tables, one row per line.
import {
  defaultMarkdownSerializer,
  MarkdownSerializer,
} from "prosemirror-markdown";
import type { Node } from "prosemirror-model";

const markdownSerializer = new MarkdownSerializer(
  {
    ...defaultMarkdownSerializer.nodes,
    table(state, node) {
      for (let rowIndex = 0; rowIndex < node.childCount; rowIndex += 1) {
        const row = node.child(rowIndex);
        const cells: string[] = [];
        for (let cellIndex = 0; cellIndex < row.childCount; cellIndex += 1) {
          const cell = row.child(cellIndex);
          cells.push(
            cell.textContent.replaceAll("|", "\\|").replaceAll("\n", " ")
          );
        }
        state.write(`| ${cells.join(" | ")} |\n`);
        if (rowIndex === 0) {
          state.write(`| ${cells.map(() => "---").join(" | ")} |\n`);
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
