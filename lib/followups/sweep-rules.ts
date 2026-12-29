import { LEASE_MS } from "@/lib/followups/lease";
import { MAX_FOLLOWUP_ATTEMPTS } from "@/lib/followups/rules";

// Which stuck follow-ups the hourly sweep should put back on the queue. Pure.

export const SWEEP_LOOKBACK_MS = 14 * 24 * 60 * 60 * 1000;
export const SWEEP_PAGE_SIZE = 50;

export type SweepFollowupRow = {
  attempts: number;
  key: string;
  status: string;
  updatedAt: Date;
};

export type SweepInteraction = {
  due: boolean;
  hasFollowup: boolean;
  key: string;
};

export function followupNeedsSweep(row: SweepFollowupRow, now: Date): boolean {
  if (row.status === "failed") {
    return row.attempts < MAX_FOLLOWUP_ATTEMPTS;
  }
  if (row.status === "queued") {
    return now.getTime() - row.updatedAt.getTime() >= LEASE_MS;
  }
  return (
    row.status === "running" &&
    now.getTime() - row.updatedAt.getTime() >= LEASE_MS
  );
}

export function interactionNeedsSweep(row: SweepInteraction): boolean {
  return row.due && !row.hasFollowup;
}

export function sweepLookbackStart(now: Date): Date {
  return new Date(now.getTime() - SWEEP_LOOKBACK_MS);
}
