import { LEASE_MS } from "@/lib/followups/lease";

// Which stuck follow-ups the hourly sweep should put back on the queue. Pure.

export type SweepFollowupRow = {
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
    return true;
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
