"use client";

import { DownloadIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import {
  AUDIT_DETAIL_STYLE,
  AuditDetail,
} from "@/components/chat/audit-detail";

type AuditPreviewRow = {
  actor: string;
  at: string;
  action: string;
  detail: string;
  outcome: string;
  resource: string;
};

type AuditPage = {
  hasMore: boolean;
  nextBefore: string | null;
  rows: AuditPreviewRow[];
};

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

async function fetchPage(url: string): Promise<AuditPage> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Could not load the audit record.");
  }
  return response.json();
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// The audit record, one page at a time. Previous and Next move through the pages; the page
// number shows where the owner is. Nothing loads until they ask for it.
export function AuditSettings() {
  const [days, setDays] = useState<number>(90);
  // The cursor of each page shown so far. The first page has none (it is the newest).
  const [trail, setTrail] = useState<(string | null)[]>([null]);
  const before = trail.at(-1);

  const pickRange = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      setDays(Number(event.currentTarget.dataset.days));
      setTrail([null]);
    },
    []
  );

  // Fixed per chosen range so the list does not refetch on every render.
  const span = useMemo(() => {
    const to = new Date();
    return { from: new Date(to.getTime() - days * DAY_MS), to };
  }, [days]);
  const query = `from=${encodeURIComponent(span.from.toISOString())}&to=${encodeURIComponent(span.to.toISOString())}`;
  const pageUrl = before
    ? `/api/audit/rows?${query}&before=${encodeURIComponent(before)}`
    : `/api/audit/rows?${query}`;
  const { data, error, isLoading } = useSWR(pageUrl, fetchPage, {
    keepPreviousData: true,
  });
  const rows = data?.rows ?? [];

  const goNext = useCallback(() => {
    if (data?.hasMore && data.nextBefore) {
      setTrail((pages) => [...pages, data.nextBefore]);
    }
  }, [data]);
  const goPrevious = useCallback(() => {
    setTrail((pages) => (pages.length > 1 ? pages.slice(0, -1) : pages));
  }, []);

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border/70 bg-card/80 p-3 shadow-[var(--shadow-card)] sm:gap-4 sm:p-5">
      <style>{AUDIT_DETAIL_STYLE}</style>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted/40 p-0.5 sm:flex sm:w-auto">
          {RANGES.map((option) => (
            <button
              aria-pressed={days === option.days}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                days === option.days
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              data-days={option.days}
              key={option.days}
              onClick={pickRange}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
        <a
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border/70 px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/50"
          download
          href={`/api/audit/export?${query}`}
        >
          <DownloadIcon aria-hidden className="size-3.5" />
          Download CSV
        </a>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading the record…</p>
      ) : error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : rows.length === 0 && trail.length === 1 ? (
        <p className="text-sm text-muted-foreground">
          Nothing recorded in this range.
        </p>
      ) : (
        <>
          <ul className="flex min-w-0 flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/60">
            {rows.map((row) => (
              <li
                className="grid min-w-0 gap-x-3 gap-y-1 px-3 py-2.5 text-xs sm:grid-cols-[8.5rem_minmax(0,1fr)_auto]"
                key={`${row.at}-${row.action}-${row.resource}-${row.detail.slice(0, 40)}`}
              >
                <span className="text-muted-foreground tabular-nums">
                  {formatTime(row.at)}
                </span>
                <span className="block min-w-0 truncate">
                  <span className="font-medium">{row.actor}</span> {row.action}
                  {row.resource ? ` · ${row.resource}` : ""}
                </span>
                <span className="text-muted-foreground sm:text-right">
                  {row.outcome}
                </span>
                {row.detail ? (
                  <div className="col-span-full min-w-0">
                    <AuditDetail detail={row.detail} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          <nav
            aria-label="Audit pages"
            className="flex items-center justify-between gap-3 text-xs"
          >
            <button
              className="rounded-md border border-border/70 px-3 py-1.5 font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
              disabled={trail.length <= 1}
              onClick={goPrevious}
              type="button"
            >
              Previous
            </button>
            <span className="text-muted-foreground tabular-nums">
              Page {trail.length} · newest first
            </span>
            <button
              className="rounded-md border border-border/70 px-3 py-1.5 font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
              disabled={!data?.hasMore}
              onClick={goNext}
              type="button"
            >
              Next
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
