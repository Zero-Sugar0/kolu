"use client";

import { DOMParser } from "prosemirror-model";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import { renderToString } from "react-dom/server";

import { MessageResponse } from "@/components/ai-elements/message";

import { documentSchema } from "./config";
import type { UISuggestion } from "./suggestions";

// Streamdown draws a code block as a frame with a language header, action buttons and
// a body whose lines are spans with no newlines between them. Turn each one back into
// a plain <pre><code> with one line per line of code, so the editor gets a code block
// with its line breaks and no header text.
const flattenCodeBlocks = (root: HTMLElement) => {
  for (const block of root.querySelectorAll('[data-streamdown="code-block"]')) {
    const code = block.querySelector("code");
    const lines = code
      ? Array.from(code.children).filter((child) => child.tagName === "SPAN")
      : [];
    const text =
      lines.length > 0
        ? lines.map((line) => line.textContent ?? "").join("\n")
        : (code?.textContent ?? block.textContent ?? "");
    const pre = document.createElement("pre");
    const codeElement = document.createElement("code");
    codeElement.textContent = text;
    pre.append(codeElement);
    block.replaceWith(pre);
  }
};

export const buildDocumentFromContent = (content: string) => {
  const parser = DOMParser.fromSchema(documentSchema);
  const stringFromMarkdown = renderToString(
    <MessageResponse>{content}</MessageResponse>
  );
  const tempContainer = document.createElement("div");
  tempContainer.innerHTML = stringFromMarkdown;
  flattenCodeBlocks(tempContainer);
  return parser.parse(tempContainer);
};

export { buildContentFromDocument } from "./markdown";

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
