"use client";

import Link from "next/link";
import type { AutopilotStatus } from "@/lib/autopilot/status";

// The autopilot status, drawn the same way in the chat, the dashboard and the workbook tab. The compact
// form is for the chat; the detailed form, for the workbook. Everything stays inside its border.

const STATUS_TONE: Record<string, string> = {
  active: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  completed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  paused: "bg-muted text-muted-foreground",
  stopped: "bg-muted text-muted-foreground",
};

function dueLabel(iso: string, now: number): string {
  const hours = Math.round((new Date(iso).getTime() - now) / 3_600_000);
  if (hours <= 0) {
    return "due now";
  }
  return hours < 48 ? `in ${hours} h` : `in ${Math.round(hours / 24)} days`;
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-lg border border-border/60 px-2.5 py-2">
      <p className="truncate text-muted-foreground text-[11px]">{label}</p>
      <p className="font-semibold text-base tabular-nums leading-tight">
        {value}
      </p>
    </div>
  );
}

export function AutopilotCards({
  autopilots,
  detailed = false,
}: {
  autopilots: AutopilotStatus[];
  detailed?: boolean;
}) {
  const now = Date.now();
  if (autopilots.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No autopilots yet. Set a goal and the agent will start on it.
      </p>
    );
  }
  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-3">
      {autopilots.map((item) => (
        <section
          className="flex w-full min-w-0 max-w-full flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3 sm:p-4"
          key={item.id}
        >
          <header className="flex min-w-0 items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate font-medium text-sm">{item.name}</h3>
              <p className="truncate text-muted-foreground text-xs">
                {item.goal}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 font-medium text-[11px] capitalize ${STATUS_TONE[item.status] ?? "bg-muted"}`}
            >
              {item.status}
            </span>
          </header>

          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
              <span className="text-muted-foreground">
                {item.counts.won} of {item.target} won
              </span>
              <span className="font-medium">{item.progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-foreground"
                style={{ width: `${item.progress}%` }}
              />
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Found" value={item.counts.found} />
            <Stat label="Contacted" value={item.sent} />
            <Stat label="Replied" value={item.counts.replied} />
            <Stat label="Waiting" value={item.counts.waiting} />
          </div>

          {item.nextChecks.length > 0 ? (
            <div className="flex min-w-0 flex-col gap-1 border-border/60 border-t pt-2.5">
              <p className="text-muted-foreground text-[11px] uppercase tracking-wide">
                Next checks
              </p>
              {item.nextChecks.slice(0, detailed ? 5 : 3).map((check) => (
                <p
                  className="flex min-w-0 justify-between gap-2 text-xs"
                  key={`${check.leadName}-${check.at}`}
                >
                  <span className="truncate">{check.leadName}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {dueLabel(check.at, now)}
                  </span>
                </p>
              ))}
            </div>
          ) : null}

          {detailed && item.topLeads.length > 0 ? (
            <div className="flex min-w-0 flex-col gap-1 border-border/60 border-t pt-2.5">
              <p className="text-muted-foreground text-[11px] uppercase tracking-wide">
                Top leads
              </p>
              {item.topLeads.map((lead) => (
                <p
                  className="flex min-w-0 justify-between gap-2 text-xs"
                  key={`${lead.name}-${lead.company ?? ""}`}
                >
                  <span className="min-w-0 truncate">
                    {lead.name}
                    {lead.company ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · {lead.company}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums capitalize">
                    {lead.status.replace(/_/g, " ")} · {lead.score}
                  </span>
                </p>
              ))}
            </div>
          ) : null}

          {detailed ? null : (
            <Link
              className="self-start text-muted-foreground text-xs underline-offset-2 hover:underline"
              href="/workbook?tab=autopilot"
            >
              Open in the workbook
            </Link>
          )}
        </section>
      ))}
    </div>
  );
}
