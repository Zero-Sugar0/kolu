import { type ReactNode, useEffect, useMemo, useState } from "react";

import { loadHighlighter } from "@/lib/highlighter";

export function useHighlightedCode(value: string, language: string) {
  // A trailing newline would render as an extra empty line.
  const code = value.endsWith("\n") ? value.slice(0, -1) : value;
  const [loaded, setLoaded] = useState<{
    highlighter: Awaited<ReturnType<typeof loadHighlighter>>;
    language: string;
  } | null>(null);
  const highlighter = loaded?.language === language ? loaded.highlighter : null;

  useEffect(() => {
    let cancelled = false;

    loadHighlighter(language)
      .then((result) => {
        if (!cancelled) {
          setLoaded({ highlighter: result, language });
        }
      })
      .catch(() => {
        // Fall back to plain text if a language module cannot be loaded.
        if (!cancelled) {
          setLoaded({ highlighter: null, language });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [language]);

  // The complete lines, highlighted. While the code streams, only the new
  // lines are tokenized, starting from the grammar state of the last one.
  const [done, setDone] = useState<{
    highlighter: typeof highlighter;
    lines: ReactNode[];
    state?: Parameters<NonNullable<typeof highlighter>["highlight"]>[1];
    text: string;
  }>({ highlighter: null, lines: [], text: "" });

  let next = done;

  if (next.highlighter !== highlighter || !code.startsWith(next.text)) {
    next = { highlighter, lines: [], text: "" };
  }

  const end = code.lastIndexOf("\n") + 1;

  if (highlighter && end > next.text.length) {
    const result = highlighter.highlight(
      code.slice(next.text.length, end - 1),
      next.state
    );

    next = {
      highlighter,
      lines: [...next.lines, ...result.lines],
      state: result.state,
      text: code.slice(0, end),
    };
  }

  if (next !== done) {
    setDone(next);
  }

  // The last line is still being written, so it is tokenized on every render.
  const tail = code.slice(end);

  return useMemo(() => {
    if (!highlighter) {
      return code.split("\n");
    }

    return [...next.lines, highlighter.highlight(tail, next.state).lines[0]];
  }, [code, highlighter, next, tail]);
}
