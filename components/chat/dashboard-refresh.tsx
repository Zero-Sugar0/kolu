"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { dashboardFromToolOutput } from "@/lib/dashboard/output";
import type { DashboardData, DashboardRange } from "@/lib/dashboard/types";
import { DashboardCard } from "./dashboard-view";

// Wraps the dashboard card with a period switch, a refresh button and an updated time. The card
// itself is unchanged. Refreshing reads the same owner-only data the agent's tool builds.

const PERIODS: { label: string; range: DashboardRange }[] = [
  { label: "Today", range: "today" },
  { label: "Week", range: "week" },
  { label: "Month", range: "month" },
];

function ago(iso: string): string {
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  );
  if (minutes < 1) {
    return "just now";
  }
  return minutes < 60
    ? `${minutes} min ago`
    : `${Math.round(minutes / 60)} h ago`;
}

export function DashboardRefreshable({
  data: initial,
}: {
  data: DashboardData;
}) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (range: DashboardRange) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/dashboard?range=${range}`);
      if (!response.ok) {
        throw new Error("The dashboard could not be refreshed.");
      }
      const next = dashboardFromToolOutput(await response.json());
      if (!next) {
        throw new Error("The dashboard could not be refreshed.");
      }
      setData(next);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The dashboard could not be refreshed."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const onPeriodClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const range = event.currentTarget.dataset.range as
        | DashboardRange
        | undefined;
      if (range) {
        load(range);
      }
    },
    [load]
  );
  const onRefreshClick = useCallback(
    () => load(data.range),
    [data.range, load]
  );

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <fieldset className="flex min-w-0 gap-1">
          <legend className="sr-only">Period</legend>
          {PERIODS.map((period) => (
            <button
              aria-pressed={data.range === period.range}
              className={`rounded-full px-3 py-1 text-xs transition-colors ${data.range === period.range ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted"}`}
              data-range={period.range}
              disabled={loading}
              key={period.range}
              onClick={onPeriodClick}
              type="button"
            >
              {period.label}
            </button>
          ))}
        </fieldset>
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-muted-foreground text-xs">
            Updated {ago(data.generatedAt)}
          </span>
          <Button
            disabled={loading}
            onClick={onRefreshClick}
            size="sm"
            type="button"
            variant="ghost"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>
      {error ? (
        <p className="break-words text-rose-700 text-xs dark:text-rose-400">
          {error}
        </p>
      ) : null}
      <DashboardCard data={data} />
    </div>
  );
}
