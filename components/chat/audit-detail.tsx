"use client";

import { CodeBlock } from "@/artifacts/report/code-block";
import { ReportBody } from "@/artifacts/report/renderer";
import { REPORT_THEMES, reportStylesheet } from "@/artifacts/report/theme";
import { detailKind } from "@/lib/audit/detail";

// The report's own look, scoped to the audit list. The list includes this style once, so each
// row can use the report's headings, tables, lists and code blocks.
export const AUDIT_DETAIL_ROOT = ".audit-detail";
export const AUDIT_DETAIL_STYLE = reportStylesheet(
  REPORT_THEMES.plain,
  AUDIT_DETAIL_ROOT
);

// One row's detail, shown the right way for what it contains.
export function AuditDetail({ detail }: { detail: string }) {
  const shown = detailKind(detail);
  if (shown.kind === "json") {
    return <CodeBlock code={shown.text} language="json" />;
  }
  if (shown.kind === "markdown") {
    return (
      <div className="audit-detail min-w-0 text-sm">
        <ReportBody markdown={shown.text} streaming={false} />
      </div>
    );
  }
  return (
    <p className="min-w-0 whitespace-pre-wrap break-words text-muted-foreground text-xs">
      {shown.text}
    </p>
  );
}
