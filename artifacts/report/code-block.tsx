"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { codeLines } from "@/artifacts/report/code-lines";

// A code sample, one row per line, with line numbers, its language and a copy button.
// Lines never wrap into each other, so a long sample scrolls sideways instead.
export function CodeBlock({
  code,
  language,
}: {
  code: string;
  language: string;
}) {
  const [copied, setCopied] = useState(false);
  const lines = codeLines(code);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(code).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      },
      () => setCopied(false)
    );
  }, [code]);

  return (
    <figure className="rpt-figure">
      <figcaption className="rpt-figure-head">
        <span>{language}</span>
        <button
          aria-label="Copy code"
          className="rpt-copy inline-flex items-center gap-1.5"
          onClick={copy}
          type="button"
        >
          {copied ? (
            <CheckIcon aria-hidden className="size-3.5" />
          ) : (
            <CopyIcon aria-hidden className="size-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </figcaption>
      <pre className="rpt-code-block">
        <code>
          {lines.map((line, index) => (
            // The lines are a fixed snapshot of the code and never reorder, so the position is a stable key.
            // biome-ignore lint/suspicious/noArrayIndexKey: static, ordered lines
            <span className="rpt-line" key={`${index}-${line.length}`}>
              <span className="rpt-line-no">{index + 1}</span>
              <span className="rpt-line-text">
                {line.length > 0 ? line : "\u00a0"}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}
