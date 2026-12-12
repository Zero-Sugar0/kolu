"use client";

import { cjk } from "@streamdown/cjk";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import type { ComponentProps, ComponentType, ReactNode } from "react";
import { Children, isValidElement, memo } from "react";
import { Streamdown } from "streamdown";
import { CodeBlock } from "@/artifacts/report/code-block";
import { codeLanguage } from "@/artifacts/report/code-lines";
import { slugify } from "@/artifacts/report/outline";
import { MermaidDiagram } from "@/components/chat/mermaid-diagram";

// The report's own renderer. Markdown is parsed by Streamdown, and every element is
// drawn by a report component that carries its own class. The look comes from the
// report stylesheet, not from restyling the chat's output.

type Components = NonNullable<ComponentProps<typeof Streamdown>["components"]>;

// The props a markdown element receives. Only the ones used are listed.
type NodeProps = {
  alt?: string;
  children?: ReactNode;
  href?: string;
  src?: string;
};

// The text inside a node, used for heading ids and for code.
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return textOf(node.props.children);
  }
  return "";
}

// A fenced block: diagrams are drawn as diagrams, everything else as a code sample.
function ReportPre({ children }: { children?: ReactNode }) {
  const [child] = Children.toArray(children);
  if (!isValidElement<{ className?: string; children?: ReactNode }>(child)) {
    return <pre className="rpt-code-block">{children}</pre>;
  }
  const info = /language-([^\s]+)/.exec(child.props.className ?? "")?.[1];
  const code = textOf(child.props.children).replace(/\n$/, "");
  if ((info ?? "").toLowerCase() === "mermaid") {
    return <MermaidDiagram source={code} />;
  }
  return <CodeBlock code={code} language={codeLanguage(info)} />;
}

// Streamdown types its component props loosely, so the map is cast once here. Each component
// still takes the props it actually uses.
const reportComponents = {
  a: ({ children, href }: NodeProps) => (
    <a className="rpt-link" href={href} rel="noreferrer" target="_blank">
      {children}
    </a>
  ),
  blockquote: ({ children }: NodeProps) => (
    <blockquote className="rpt-quote">{children}</blockquote>
  ),
  code: ({ children }: NodeProps) => (
    <code className="rpt-code">{children}</code>
  ),
  h1: ({ children }: NodeProps) => <h1 className="rpt-h1">{children}</h1>,
  h2: ({ children }: NodeProps) => (
    <h2 className="rpt-h2" id={slugify(textOf(children))}>
      <span>{children}</span>
    </h2>
  ),
  h3: ({ children }: NodeProps) => <h3 className="rpt-h3">{children}</h3>,
  hr: () => <hr className="rpt-hr" />,
  img: ({ alt, src }: NodeProps) => (
    // Markdown images come from arbitrary URLs, so they are not routed through next/image.
    // biome-ignore lint/performance/noImgElement: arbitrary markdown image URLs
    <img alt={alt ?? ""} className="rpt-img" src={src} />
  ),
  li: ({ children }: NodeProps) => <li>{children}</li>,
  ol: ({ children }: NodeProps) => <ol className="rpt-list">{children}</ol>,
  p: ({ children }: NodeProps) => <p className="rpt-p">{children}</p>,
  pre: ReportPre,
  table: ({ children }: NodeProps) => (
    <div className="rpt-table-wrap">
      <table className="rpt-table">{children}</table>
    </div>
  ),
  td: ({ children }: NodeProps) => <td className="rpt-td">{children}</td>,
  th: ({ children }: NodeProps) => <th className="rpt-th">{children}</th>,
  ul: ({ children }: NodeProps) => <ul className="rpt-list">{children}</ul>,
} satisfies Record<string, ComponentType<NodeProps>> as unknown as Components;

const reportPlugins = { cjk, math, mermaid };

// The rendered body of a report. It is memoised, so a streaming update only re-renders
// the part of the report that changed.
export const ReportBody = memo(function ReportBodyView({
  markdown,
  streaming,
}: {
  markdown: string;
  streaming: boolean;
}) {
  return (
    <Streamdown
      components={reportComponents}
      isAnimating={streaming}
      plugins={reportPlugins}
    >
      {markdown}
    </Streamdown>
  );
});
