"use client";

import {
  defaultMarkdownSerializer,
  MarkdownSerializer,
} from "prosemirror-markdown";
import { DOMParser, type Node } from "prosemirror-model";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import { renderToString } from "react-dom/server";

import { MessageResponse } from "@/components/ai-elements/message";

import { documentSchema } from "./config";
import type { UISuggestion } from "./suggestions";

export const buildDocumentFromContent = (content: string) => {
  const parser = DOMParser.fromSchema(documentSchema);
  const stringFromMarkdown = renderToString(
    <MessageResponse>{content}</MessageResponse>
  );
  const tempContainer = document.createElement("div");
  tempContainer.innerHTML = stringFromMarkdown;
  return parser.parse(tempContainer);
};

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

export const createDecorations = (
  suggestions: UISuggestion[],
  _view: EditorView
) => {
  const decorations: Decoration[] = [];

  for (const suggestion of suggestions) {
    decorations.push(
      Decoration.inline(
        suggestion.selectionStart,
        suggestion.selectionEnd,
        {
          class: "suggestion-highlight",
          "data-suggestion-id": suggestion.id,
        },
        {
          suggestionId: suggestion.id,
          type: "highlight",
        }
      )
    );
  }

  return DecorationSet.create(_view.state.doc, decorations);
};
