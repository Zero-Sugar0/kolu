"use client";

import { DownloadIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import { MessageResponse } from "@/components/ai-elements/message";

type AuditPreviewRow = {
  at: string;
  actor: string;
  action: string;
  resource: string;
  outcome: string;
  detail: string;
};

type AuditPage = {
  rows: AuditPreviewRow[];
  hasMore: boolean;
  nextBefore: string | null;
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

export function AuditSettings() {
  const [days, setDays] = useState<number>(90);
  const pickRange = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      setDays(Number(event.currentTarget.dataset.days));
    },
    []
  );
  // Fixed per chosen range so the list does not refetch on every render.
  const span = useMemo(() => {
    const to = new Date();
    return { from: new Date(to.getTime() - days * DAY_MS), to };
  }, [days]);
  const query = `from=${encodeURIComponent(span.from.toISOString())}&to=${encodeURIComponent(span.to.toISOString())}`;
  const { data, error, isLoading } = useSWR(
    `/api/audit/rows?${query}`,
    fetchPage
  );
  const [olderPages, setOlderPages] = useState<AuditPage[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<string | null>(null);
  const lastPage = olderPages.at(-1) ?? data;
  const rows = [
    ...(data?.rows ?? []),
    ...olderPages.flatMap((page) => page.rows),
  ];

  const cursor = lastPage?.nextBefore ?? null;
  const loadOlder = useCallback(async () => {
    if (!cursor) {
      return;
    }
    setLoadingOlder(true);
    setOlderError(null);
    try {
      const response = await fetch(
        `/api/audit/rows?${query}&before=${encodeURIComponent(cursor)}`
      );
      if (!response.ok) {
        throw new Error("Could not load older rows.");
      }
      const page: AuditPage = await response.json();
      setOlderPages((pages) => [...pages, page]);
    } catch (caught) {
      setOlderError(
        caught instanceof Error ? caught.message : "Could not load older rows."
      );
    } finally {
      setLoadingOlder(false);
    }
  }, [cursor, query]);

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border/70 bg-card/80 p-3 shadow-[var(--shadow-card)] sm:gap-4 sm:p-5">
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
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing recorded in this range.
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Newest first. The CSV has every row in the range.
          </p>
          <ul className="flex min-w-0 flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/60">
            {rows.map((row) => (
              <li
                className="grid min-w-0 gap-x-3 gap-y-0.5 px-3 py-2 text-xs sm:grid-cols-[8.5rem_minmax(0,1fr)_auto]"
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
                  <div className="prose prose-sm dark:prose-invert col-span-full min-w-0 max-w-none break-words text-muted-foreground prose-p:my-1 prose-headings:my-2 prose-ul:my-1 prose-ol:my-1 prose-pre:overflow-x-auto prose-table:block prose-table:overflow-x-auto">
                    <MessageResponse>{row.detail}</MessageResponse>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          {olderError ? (
            <p className="text-xs text-destructive">{olderError}</p>
          ) : null}
          {lastPage?.hasMore ? (
            <button
              className="self-center rounded-md border border-border/70 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-60"
              disabled={loadingOlder}
              onClick={loadOlder}
              type="button"
            >
              {loadingOlder ? "Loading…" : "Load older"}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
