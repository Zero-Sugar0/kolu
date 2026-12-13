"use client";

import { python } from "@codemirror/lang-python";
import { EditorState, Transaction } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { memo, useEffect, useRef } from "react";
import type { Suggestion } from "@/lib/db/schema";

type EditorProps = {
  content: string;
  onSaveContent: (updatedContent: string, debounce: boolean) => void;
  status: "streaming" | "idle";
  isCurrentVersion: boolean;
  currentVersionIndex: number;
  suggestions: Suggestion[];
};

function PureCodeEditor({ content, onSaveContent, status }: EditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<EditorView | null>(null);
  const userScrolledRef = useRef(false);
  // The editor is created once. Its listeners read the latest props through these refs,
  // so a new content string never rebuilds the editor (which reset the scroll position).
  const initialContentRef = useRef(content);
  const onSaveRef = useRef(onSaveContent);
  const statusRef = useRef(status);

  useEffect(() => {
    onSaveRef.current = onSaveContent;
    statusRef.current = status;
  }, [onSaveContent, status]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const transaction = update.transactions.find(
          (tr) => !tr.annotation(Transaction.remote)
        );

        if (transaction) {
          onSaveRef.current(update.state.doc.toString(), true);
        }
      }
    });

    const scrollListener = EditorView.domEventHandlers({
      scroll() {
        if (statusRef.current !== "streaming") {
          return;
        }
        const dom = editorRef.current?.scrollDOM;
        if (!dom) {
          return;
        }
        const atBottom =
          dom.scrollHeight - dom.scrollTop - dom.clientHeight < 40;
        userScrolledRef.current = !atBottom;
      },
    });

    const view = new EditorView({
      parent: container,
      state: EditorState.create({
        doc: initialContentRef.current,
        extensions: [
          basicSetup,
          python(),
          oneDark,
          // Long lines (CSV rows, long strings) wrap inside the panel instead of
          // running off the screen, so the whole code can be read on a phone.
          EditorView.lineWrapping,
          updateListener,
          scrollListener,
        ],
      }),
    });
    editorRef.current = view;

    return () => {
      view.destroy();
      editorRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (status !== "streaming") {
      userScrolledRef.current = false;
    }
  }, [status]);

  useEffect(() => {
    const view = editorRef.current;
    if (!view) {
      return;
    }
    const currentContent = view.state.doc.toString();

    if (currentContent === content) {
      return;
    }

    view.dispatch(
      view.state.update({
        annotations: [Transaction.remote.of(true)],
        changes: {
          from: 0,
          insert: content,
          to: currentContent.length,
        },
      })
    );

    if (status === "streaming" && !userScrolledRef.current) {
      requestAnimationFrame(() => {
        const dom = editorRef.current?.scrollDOM;
        if (dom) {
          dom.scrollTo({ top: dom.scrollHeight });
        }
      });
    }
  }, [content, status]);

  return (
    <div
      className="not-prose relative w-full min-h-[300px] pb-[calc(50dvh)]"
      ref={containerRef}
    />
  );
}

export const CodeEditor = memo(PureCodeEditor, (prevProps, nextProps) => {
  if (prevProps.status === "streaming" && nextProps.status === "streaming") {
    return false;
  }

  if (prevProps.content !== nextProps.content) {
    return false;
  }

  if (prevProps.status !== nextProps.status) {
    return false;
  }

  if (prevProps.currentVersionIndex !== nextProps.currentVersionIndex) {
    return false;
  }

  return true;
});
