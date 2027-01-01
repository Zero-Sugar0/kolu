// Turns generic sweep-plan results into check-in findings. Pure.

import type { SweepPlanStep } from "@/lib/agent-runs/app-sweep-plan";
import {
  playbookFor,
  type SweepCategory,
} from "@/lib/agent-runs/app-sweep-playbooks";
import {
  asRecord,
  asString,
  clip,
  firstTime,
  listFromResult,
  parseTime,
  SWEEP_FINDING_CAP,
  type SweepFinding,
} from "@/lib/agent-runs/app-sweep-rules";

function fieldValue(row: Record<string, unknown>, fields: string[]): unknown {
  const props = asRecord(row.properties) ?? asRecord(row.fields);
  for (const field of fields) {
    if (row[field] !== undefined && row[field] !== null) {
      return row[field];
    }
    if (props && props[field] !== undefined && props[field] !== null) {
      return props[field];
    }
  }
  return null;
}

function itemId(row: Record<string, unknown>, fields: string[]): string | null {
  return asString(fieldValue(row, fields));
}

function itemTitle(row: Record<string, unknown>, fields: string[]): string {
  return asString(fieldValue(row, fields)) ?? "Untitled item";
}

function itemStatus(row: Record<string, unknown>, fields: string[]): string {
  return (asString(fieldValue(row, fields)) ?? "").toLowerCase();
}

function itemDate(row: Record<string, unknown>, fields: string[]): Date | null {
  const direct = firstTime(row, fields);
  if (direct) {
    return direct;
  }
  const props = asRecord(row.properties) ?? asRecord(row.fields);
  return props ? firstTime(props, fields) : parseTime(fieldValue(row, fields));
}

function statusWaiting(status: string, waiting: string[]): boolean {
  if (!status) {
    return waiting.length === 0;
  }
  return waiting.some((entry) => status.includes(entry.toLowerCase()));
}

export function findingsFromPlanStep(input: {
  category: SweepCategory;
  now: Date;
  result: unknown;
  step: SweepPlanStep;
  toolkit: string;
}): SweepFinding[] {
  const playbook = playbookFor(input.category);
  const findings: SweepFinding[] = [];
  const staleMs = playbook.staleDays * 24 * 3_600_000;
  for (const row of listFromResult(input.result)) {
    const id = itemId(row, input.step.interpret.idFields);
    if (!id) {
      continue;
    }
    const status = itemStatus(row, input.step.interpret.statusFields);
    const date = itemDate(row, input.step.interpret.dateFields);
    const waiting = statusWaiting(
      status,
      input.step.interpret.waitingStatuses.length > 0
        ? input.step.interpret.waitingStatuses
        : playbook.waitingStatuses
    );
    const overdue = Boolean(
      date && date.getTime() < input.now.getTime() && waiting
    );
    const stale = Boolean(
      date && input.now.getTime() - date.getTime() >= staleMs
    );
    if (!(waiting || overdue || stale)) {
      continue;
    }
    const kind = overdue ? "overdue" : stale && !waiting ? "stale" : "waiting";
    const title = itemTitle(row, input.step.interpret.titleFields);
    findings.push({
      detail: clip(
        `${title}${status ? ` · ${status}` : ""}${date ? ` · ${date.toISOString().slice(0, 10)}` : ""}`
      ),
      href:
        asString(row.url) ??
        asString(row.html_url) ??
        asString(row.webLink) ??
        undefined,
      label: overdue
        ? "Overdue in a connected app"
        : stale && !waiting
          ? "Stale in a connected app"
          : "Waiting in a connected app",
      proposedAction: {
        action: input.step.proposedAction.action,
        summary: `${input.step.proposedAction.summary}: ${title}`,
      },
      subject: `app:${input.toolkit}:${kind}:${id}`,
      urgency: overdue ? 84 : waiting ? 68 : 42,
    });
    if (findings.length >= SWEEP_FINDING_CAP) {
      break;
    }
  }
  return findings;
}
