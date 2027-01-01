import "server-only";

import { and, desc, eq, gte, lte } from "drizzle-orm";
import { type AuditRow, auditRows } from "@/lib/audit/rows";
import { db } from "@/lib/db/queries";
import {
  mission,
  missionActionLog,
  missionApproval,
  missionEvent,
} from "@/lib/db/schema";

const LIMIT = 5000;
// Below this span a busy window is reported as incomplete rather than split again.
const MIN_WINDOW_MS = 1000;

type WindowResult = { rows: AuditRow[]; truncated: boolean };

// Everything the owner's missions and approvals recorded between two dates, at
// most `limit` rows from each source (newest first).
async function loadWindow(
  userId: string,
  from: Date,
  to: Date,
  limit: number
): Promise<WindowResult> {
  const actions = await db
    .select({
      createdAt: missionActionLog.createdAt,
      error: missionActionLog.error,
      missionTitle: mission.title,
      output: missionActionLog.output,
      status: missionActionLog.status,
      toolName: missionActionLog.toolName,
    })
    .from(missionActionLog)
    .innerJoin(mission, eq(missionActionLog.missionId, mission.id))
    .where(
      and(
        eq(mission.userId, userId),
        gte(missionActionLog.createdAt, from),
        lte(missionActionLog.createdAt, to)
      )
    )
    .orderBy(desc(missionActionLog.createdAt))
    .limit(limit);

  const approvals = await db
    .select({
      action: missionApproval.action,
      createdAt: missionApproval.createdAt,
      decidedAt: missionApproval.decidedAt,
      decisionNote: missionApproval.decisionNote,
      missionTitle: mission.title,
      status: missionApproval.status,
      summary: missionApproval.summary,
    })
    .from(missionApproval)
    .leftJoin(mission, eq(missionApproval.missionId, mission.id))
    .where(
      and(
        eq(missionApproval.userId, userId),
        gte(missionApproval.createdAt, from),
        lte(missionApproval.createdAt, to)
      )
    )
    .orderBy(desc(missionApproval.createdAt))
    .limit(limit);

  const notes = await db
    .select({
      createdAt: missionEvent.createdAt,
      kind: missionEvent.kind,
      missionTitle: mission.title,
      summary: missionEvent.summary,
    })
    .from(missionEvent)
    .innerJoin(mission, eq(missionEvent.missionId, mission.id))
    .where(
      and(
        eq(mission.userId, userId),
        gte(missionEvent.createdAt, from),
        lte(missionEvent.createdAt, to)
      )
    )
    .orderBy(desc(missionEvent.createdAt))
    .limit(limit);

  return {
    rows: auditRows({ actions, approvals, clipDetail: false, notes }),
    truncated: [actions, approvals, notes].some((list) => list.length >= limit),
  };
}

// A page of the record, newest first, capped per source at `limit`.
export async function loadAuditRows(
  userId: string,
  from: Date,
  to: Date,
  limit = LIMIT
): Promise<AuditRow[]> {
  return (await loadWindow(userId, from, to, limit)).rows;
}

// The whole record between two dates. A window whose sources hit the cap is
// split in half and each half loaded, so no row is dropped. `complete` is false
// only when a window is too busy to split any further.
export async function loadCompleteAuditRows(
  userId: string,
  from: Date,
  to: Date
): Promise<{ rows: AuditRow[]; complete: boolean }> {
  const rows: AuditRow[] = [];
  let complete = true;

  async function collect(start: Date, end: Date): Promise<void> {
    const result = await loadWindow(userId, start, end, LIMIT);
    const span = end.getTime() - start.getTime();
    if (result.truncated && span >= MIN_WINDOW_MS) {
      const mid = new Date(start.getTime() + Math.floor(span / 2));
      await collect(mid, end);
      await collect(start, new Date(mid.getTime() - 1));
      return;
    }
    if (result.truncated) {
      complete = false;
    }
    for (const row of result.rows) {
      rows.push(row);
    }
  }

  await collect(from, to);
  rows.sort((a, b) => a.at.getTime() - b.at.getTime());
  return { complete, rows };
}
