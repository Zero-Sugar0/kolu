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

// Everything the owner's missions and approvals recorded between two dates.
export async function loadAuditRows(
  userId: string,
  from: Date,
  to: Date,
  limit = LIMIT
): Promise<AuditRow[]> {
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

  return auditRows({
    actions,
    approvals,
    notes,
  });
}
