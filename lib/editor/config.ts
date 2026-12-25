import { textblockTypeInputRule } from "prosemirror-inputrules";
import { type NodeSpec, Schema } from "prosemirror-model";
import { schema } from "prosemirror-schema-basic";
import { addListNodes } from "prosemirror-schema-list";
import type { Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import type { MutableRefObject } from "react";

import { buildContentFromDocument } from "./markdown";

const cellAlign = (element: HTMLElement) => {
  const raw = (
    element.style.textAlign ||
    element.getAttribute("align") ||
    ""
  ).toLowerCase();
  return raw === "center" || raw === "right" || raw === "left" ? raw : null;
};

const getCellAttrs = (dom: Node) => {
  const element = dom as HTMLElement;
  return {
    align: cellAlign(element),
    colspan: Number(element.getAttribute("colspan") ?? 1),
    rowspan: Number(element.getAttribute("rowspan") ?? 1),
  };
};

const cellDomAttrs = (node: { attrs: Record<string, unknown> }) => {
  const attrs: Record<string, string | number> = {
    colspan: Number(node.attrs.colspan ?? 1),
    rowspan: Number(node.attrs.rowspan ?? 1),
  };
  if (typeof node.attrs.align === "string") {
    attrs.align = node.attrs.align;
    attrs.style = `text-align:${node.attrs.align}`;
  }
  return attrs;
};

const tableCellSpec: NodeSpec = {
  attrs: {
    align: { default: null },
    colspan: { default: 1 },
    rowspan: { default: 1 },
  },
  // Paragraphs only. Cells must not hold blocks: tables are blocks now, so a
  // "block+" cell could require a table, which requires cells, and the schema
  // never finishes filling a new table.
  content: "paragraph+",
  isolating: true,
  parseDOM: [{ getAttrs: getCellAttrs, tag: "td" }],
  tableRole: "cell",
  toDOM: (node) => ["td", cellDomAttrs(node), 0],
};

const baseNodes = addListNodes(schema.spec.nodes, "paragraph block*", "block");
const nodesWithTables = baseNodes
  .addBefore("paragraph", "table", {
    content: "table_row+",
    group: "block",
    isolating: true,
    parseDOM: [{ tag: "table" }],
    tableRole: "table",
    toDOM: () => ["div", { class: "pm-table-wrap" }, ["table", ["tbody", 0]]],
  })
  .addBefore("paragraph", "table_row", {
    content: "(table_cell | table_header)+",
    parseDOM: [{ tag: "tr" }],
    tableRole: "row",
    toDOM: () => ["tr", 0],
  })
  .addBefore("paragraph", "table_cell", tableCellSpec)
  .addBefore("paragraph", "table_header", {
    ...tableCellSpec,
    parseDOM: [{ getAttrs: getCellAttrs, tag: "th" }],
    tableRole: "header_cell",
    toDOM: (node) => ["th", cellDomAttrs(node), 0],
  });

export const documentSchema = new Schema({
  marks: schema.spec.marks,
  nodes: nodesWithTables,
});

export function headingRule(level: number) {
  return textblockTypeInputRule(
    new RegExp(`^(#{1,${level}})\\s$`),
    documentSchema.nodes.heading,
    () => ({ level })
  );
}

export const handleTransaction = ({
  transaction,
  editorRef,
  onSaveContent,
}: {
  transaction: Transaction;
  editorRef: MutableRefObject<EditorView | null>;
  onSaveContent: (updatedContent: string, debounce: boolean) => void;
}) => {
  if (!editorRef?.current) {
    return;
  }

  const newState = editorRef.current.state.apply(transaction);
  editorRef.current.updateState(newState);

  if (transaction.docChanged && !transaction.getMeta("no-save")) {
    const updatedContent = buildContentFromDocument(newState.doc);

    if (transaction.getMeta("no-debounce")) {
      onSaveContent(updatedContent, false);
    } else {
      onSaveContent(updatedContent, true);
    }
  }
};
