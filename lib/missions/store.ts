import { bareRunId, isSameMissionRun } from "@/lib/missions/run-id";
import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  sql,
} from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  type Mission,
  type MissionApproval,
  type MissionEvent,
  mission,
  missionApproval,
  missionCycleBilling,
  missionEvent,
} from "@/lib/db/schema";
import { redactApprovalText } from "@/lib/missions/approval-feedback";
import { isCycleApprovalKey } from "@/lib/missions/prompt-frame";
import {
  APPROVAL_TTL_MS,
  type ApprovalDecision,
  canTransition,
  DEFAULT_MISSION_RULES,
  type MissionAction,
  type MissionRules,
  type MissionStatus,
  parseMissionRules,
} from "@/lib/missions/rules";

export async function createMission(input: {
  chatId?: string | null;
  goal: string;
  idempotencyKey?: string;
  modelId?: string;
  rules?: unknown;
  startAt?: Date | null;
  title: string;
  userId: string;
}): Promise<Mission> {
  if (input.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(mission)
      .where(
        and(
          eq(mission.userId, input.userId),
          eq(mission.idempotencyKey, input.idempotencyKey)
        )
      )
      .limit(1);
    if (existing) {
      return existing;
    }
  }
  const rules: MissionRules = parseMissionRules({
    ...DEFAULT_MISSION_RULES,
    ...(input.rules && typeof input.rules === "object" ? input.rules : {}),
  });
  const [row] = await db
    .insert(mission)
    .values({
      chatId: input.chatId ?? null,
      goal: input.goal,
      idempotencyKey: input.idempotencyKey ?? null,
      modelId: input.modelId ?? DEFAULT_MODEL_ID,
      rules,
      startAt: input.startAt ?? null,
      title: input.title.slice(0, 200),
      userId: input.userId,
    })
    .returning();
  return row;
}

export const DEFAULT_MODEL_ID = "openai/gpt-6-luna";

// Rules can be changed while the mission is live. The workflow reads them at
// the start of every cycle, so a change applies from the next cycle.
export async function updateMissionRules(
  id: string,
  rules: MissionRules
): Promise<Mission | undefined> {
  const [row] = await db
    .update(mission)
    .set({ rules, updatedAt: new Date() })
    .where(
      and(
        eq(mission.id, id),
        inArray(mission.status, ["active", "waiting", "paused"])
      )
    )
    .returning();
  return row;
}

export async function getMission(id: string): Promise<Mission | undefined> {
  const [row] = await db.select().from(mission).where(eq(mission.id, id));
  return row;
}

export function listMissions(userId: string): Promise<Mission[]> {
  return db
    .select()
    .from(mission)
    .where(eq(mission.userId, userId))
    .orderBy(desc(mission.updatedAt))
    .limit(100);
}

// Moves an active or waiting mission into a cycle. A paused or ended mission
// is left alone, and the caller reads back the status it actually has.
// Marks the end of a cycle's work as waiting, but only while the mission is
// still active, so a pause made during the cycle is not overwritten.
export async function markWaiting(id: string): Promise<void> {
  await db
    .update(mission)
    .set({ status: "waiting", updatedAt: new Date() })
    .where(and(eq(mission.id, id), eq(mission.status, "active")));
}

// Begins a cycle only for the run that owns the mission, and never moves the cycle
// counter backwards. A replaced run gets "superseded" and must not work the cycle.
export async function beginCycle(
  id: string,
  cycle: number,
  runId: string
): Promise<string | undefined> {
  const [row] = await db
    .update(mission)
    .set({
      cycles: cycle,
      status: "active",
      updatedAt: new Date(),
      waitKey: null,
    })
    .where(
      and(
        eq(mission.id, id),
        // The run reads its id back with the SDK prefix; the mission stores the bare id.
        eq(mission.runId, bareRunId(runId)),
        lte(mission.cycles, cycle),
        inArray(mission.status, ["active", "waiting"])
      )
    )
    .returning({ status: mission.status });
  if (row) {
    return row.status;
  }
  const current = await getMission(id);
  if (!current) {
    return;
  }
  return isSameMissionRun(current.runId, runId) ? current.status : "superseded";
}

export async function setRunId(id: string, runId: string) {
  await db
    .update(mission)
    .set({ runId, updatedAt: new Date() })
    .where(eq(mission.id, id));
}

// Status changes go through canTransition, so a stopped mission cannot be
// revived by a late workflow step.
export async function setMissionStatus(
  id: string,
  to: MissionStatus,
  extra: Partial<Pick<Mission, "cycles" | "lastError">> = {}
): Promise<boolean> {
  const current = await getMission(id);
  if (!current || !canTransition(current.status as MissionStatus, to)) {
    return false;
  }
  await db
    .update(mission)
    .set({
      ...extra,
      completedAt: to === "completed" ? new Date() : undefined,
      status: to,
      stoppedAt: to === "stopped" ? new Date() : undefined,
      updatedAt: new Date(),
    })
    .where(eq(mission.id, id));
  return true;
}

export async function recordMissionEvent(input: {
  data?: Record<string, unknown>;
  kind: string;
  missionId: string;
  summary: string;
}): Promise<MissionEvent> {
  const [row] = await db
    .insert(missionEvent)
    .values({
      data: input.data ?? null,
      kind: input.kind,
      missionId: input.missionId,
      summary: input.summary.slice(0, 2000),
    })
    .returning();
  return row;
}

export const EVENT_PAGE_SIZE = 30;

// Newest first. Pass `before` (the createdAt of the oldest event already shown)
// to get the next page further back.
export async function listMissionEvents(
  missionId: string,
  options: { before?: Date; limit?: number } = {}
): Promise<{ events: MissionEvent[]; nextBefore: string | null }> {
  const limit = Math.min(Math.max(options.limit ?? EVENT_PAGE_SIZE, 1), 100);
  const rows = await db
    .select()
    .from(missionEvent)
    .where(
      options.before
        ? and(
            eq(missionEvent.missionId, missionId),
            lt(missionEvent.createdAt, options.before)
          )
        : eq(missionEvent.missionId, missionId)
    )
    .orderBy(desc(missionEvent.createdAt))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const events = rows.slice(0, limit);
  const last = events.at(-1);
  return {
    events,
    nextBefore: hasMore && last ? last.createdAt.toISOString() : null,
  };
}

export async function countMissionEventsByKind(
  missionId: string,
  kind: string
): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`count(*)` })
    .from(missionEvent)
    .where(
      and(eq(missionEvent.missionId, missionId), eq(missionEvent.kind, kind))
    );
  return Number(row?.total ?? 0);
}

export async function findMissionEventByKind(
  missionId: string,
  kind: string,
  cycle: number
): Promise<MissionEvent | undefined> {
  const { events } = await listMissionEvents(missionId, { limit: 100 });
  return events.find(
    (event) => event.kind === kind && event.data?.cycle === cycle
  );
}

export async function createApproval(input: {
  action: MissionAction;
  // Why the owner is being asked. Required, and shown on every surface.
  reason: string;
  // Null for an approval the agent requests outside any mission.
  missionId: string | null;
  // A retried cycle asks for the same approval again. With a key, the approval already
  // made for that key is returned instead of a duplicate.
  idempotencyKey?: string;
  payload?: Record<string, unknown>;
  summary: string;
  userId: string;
}): Promise<MissionApproval> {
  if (input.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(missionApproval)
      .where(
        and(
          eq(missionApproval.userId, input.userId),
          input.missionId
            ? eq(missionApproval.missionId, input.missionId)
            : isNull(missionApproval.missionId),
          sql`${missionApproval.payload}->>'idempotencyKey' = ${input.idempotencyKey}`
        )
      )
      .limit(1);
    if (existing) {
      return existing;
    }
  }
  const reason = input.reason.trim().slice(0, 500);
  if (!reason) {
    throw new Error("An approval needs a reason.");
  }
  const [row] = await db
    .insert(missionApproval)
    .values({
      action: input.action,
      expiresAt: new Date(Date.now() + APPROVAL_TTL_MS),
      missionId: input.missionId,
      payload: input.idempotencyKey
        ? { ...input.payload, idempotencyKey: input.idempotencyKey }
        : (input.payload ?? null),
      reason,
      summary: input.summary.slice(0, 2000),
      userId: input.userId,
    })
    .returning();
  // A new approval also appears as a card in the owner's channel. The post is not awaited, so a slow
  // channel never holds up the run; a failed post is logged and the approval stays on the other pages.
  import("@/lib/channels/approvals")
    .then((m) => m.postApprovalCard(row))
    .catch(() => undefined);
  return row;
}

export async function markApprovalReminded(id: string) {
  await db
    .update(missionApproval)
    .set({ remindedAt: new Date() })
    .where(
      and(eq(missionApproval.id, id), eq(missionApproval.status, "pending"))
    );
}

export async function getApproval(
  id: string
): Promise<MissionApproval | undefined> {
  const [row] = await db
    .select()
    .from(missionApproval)
    .where(eq(missionApproval.id, id));
  return row;
}

// Approvals not tied to a mission (for example, from an event run) since a time.
export function listStandaloneApprovals(
  userId: string,
  since: Date
): Promise<MissionApproval[]> {
  return db
    .select()
    .from(missionApproval)
    .where(
      and(
        eq(missionApproval.userId, userId),
        isNull(missionApproval.missionId),
        gte(missionApproval.createdAt, since)
      )
    )
    .orderBy(asc(missionApproval.createdAt));
}

export function listUnknownApprovals(
  userId: string
): Promise<MissionApproval[]> {
  return db
    .select()
    .from(missionApproval)
    .where(
      and(
        eq(missionApproval.userId, userId),
        eq(missionApproval.status, "unknown")
      )
    )
    .orderBy(desc(missionApproval.createdAt))
    .limit(100);
}

export function listPendingApprovals(
  userId: string
): Promise<MissionApproval[]> {
  return db
    .select()
    .from(missionApproval)
    .where(
      and(
        eq(missionApproval.userId, userId),
        eq(missionApproval.status, "pending")
      )
    )
    .orderBy(desc(missionApproval.createdAt))
    .limit(100);
}

export type RecentApprovalDecision = {
  action: string;
  decidedAt: Date | null;
  id: string;
  status: string;
  summary: string;
};

// Recent owner decisions for a review prompt. Summaries are short and redacted.
// These rows stay on missionApproval; they are not copied into business memory.
export async function listRecentDecidedApprovals(
  userId: string,
  limit = 8
): Promise<RecentApprovalDecision[]> {
  const rows = await db
    .select({
      action: missionApproval.action,
      decidedAt: missionApproval.decidedAt,
      id: missionApproval.id,
      status: missionApproval.status,
      summary: missionApproval.summary,
    })
    .from(missionApproval)
    .where(
      and(
        eq(missionApproval.userId, userId),
        inArray(missionApproval.status, [
          "approved",
          "rejected",
          "expired",
          "sent",
          "failed",
        ])
      )
    )
    .orderBy(desc(missionApproval.decidedAt), desc(missionApproval.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    action: row.action,
    decidedAt: row.decidedAt,
    id: row.id,
    status: row.status,
    summary: redactApprovalText(row.summary),
  }));
}

export function describeRecentApprovalDecisions(
  rows: RecentApprovalDecision[]
): string {
  if (rows.length === 0) {
    return "";
  }
  return [
    "Recent owner decisions:",
    ...rows.map((row) => {
      const when = row.decidedAt?.toISOString() ?? "unknown time";
      return `- ${row.status} ${row.action} at ${when}: ${row.summary}`;
    }),
  ].join("\n");
}

// Only a pending approval can be decided. The first decision wins.
export async function decideApproval(
  id: string,
  decision: ApprovalDecision
): Promise<MissionApproval | undefined> {
  const [row] = await db
    .update(missionApproval)
    .set({
      decidedAt: new Date(),
      decisionNote: decision.note?.slice(0, 1000) ?? null,
      status: decision.decision,
    })
    .where(
      and(eq(missionApproval.id, id), eq(missionApproval.status, "pending"))
    )
    .returning();
  return row;
}

// Moves an approved action to "sending" before it is sent. Only one caller can win,
// so a repeated run cannot send the same action twice.
export async function claimApprovalForSend(id: string): Promise<boolean> {
  const rows = await db
    .update(missionApproval)
    .set({ sendingAt: new Date(), status: "sending" })
    .where(
      and(eq(missionApproval.id, id), eq(missionApproval.status, "approved"))
    )
    .returning({ id: missionApproval.id });
  return rows.length > 0;
}

// Records the outcome of a send. "unknown" means the send may or may not have happened.
export async function finishApprovalSend(
  id: string,
  status: "sent" | "failed" | "unknown",
  note?: string
): Promise<void> {
  await db
    .update(missionApproval)
    .set(
      note === undefined
        ? { status }
        : { decisionNote: note.slice(0, 1000), status }
    )
    .where(
      and(eq(missionApproval.id, id), eq(missionApproval.status, "sending"))
    );
}

// Records what happened after an approval, such as a payment that was carried out.
export async function noteApprovalOutcome(
  id: string,
  note: string
): Promise<void> {
  await db
    .update(missionApproval)
    .set({ decisionNote: note.slice(0, 1000) })
    .where(eq(missionApproval.id, id));
}

export function listMissionApprovals(
  missionId: string
): Promise<MissionApproval[]> {
  return db
    .select()
    .from(missionApproval)
    .where(eq(missionApproval.missionId, missionId))
    .orderBy(desc(missionApproval.createdAt))
    .limit(100);
}

// Approvals queued in one cycle. A retried cycle recovers these ids even if the
// planner threw after inserting the rows.
export async function listCycleApprovalIds(
  missionId: string,
  cycle: number
): Promise<string[]> {
  const rows = await db
    .select({
      createdAt: missionApproval.createdAt,
      id: missionApproval.id,
      payload: missionApproval.payload,
    })
    .from(missionApproval)
    .where(eq(missionApproval.missionId, missionId))
    .orderBy(asc(missionApproval.createdAt));
  return rows
    .filter((row) => isCycleApprovalKey(row.payload?.idempotencyKey, cycle))
    .map((row) => row.id);
}

export async function expireApproval(id: string) {
  await db
    .update(missionApproval)
    .set({ decidedAt: new Date(), status: "expired" })
    .where(
      and(eq(missionApproval.id, id), eq(missionApproval.status, "pending"))
    );
}

// Outbound sends today, used by the quota check. Counts events, not guesses.

export async function activeMissionIds(userId: string) {
  const rows = await db
    .select({ id: mission.id })
    .from(mission)
    .where(
      and(
        eq(mission.userId, userId),
        inArray(mission.status, ["active", "waiting", "paused"])
      )
    );
  return rows.map((row) => row.id);
}

export async function setMissionWaitKey(
  id: string,
  waitKey: string | null
): Promise<void> {
  await db
    .update(mission)
    .set({ updatedAt: new Date(), waitKey })
    .where(eq(mission.id, id));
}

// Claims the wait key, so one event wakes a mission once.
export async function claimMissionWaitKey(
  id: string,
  waitKey: string
): Promise<boolean> {
  const rows = await db
    .update(mission)
    .set({ updatedAt: new Date(), waitKey: null })
    .where(and(eq(mission.id, id), eq(mission.waitKey, waitKey)))
    .returning({ id: mission.id });
  return rows.length > 0;
}

export async function findMissionsWaitingFor(
  userId: string,
  keys: string[]
): Promise<{ id: string; runId: string | null; waitKey: string }[]> {
  if (keys.length === 0) {
    return [];
  }
  const rows = await db
    .select({ id: mission.id, runId: mission.runId, waitKey: mission.waitKey })
    .from(mission)
    .where(
      and(
        eq(mission.userId, userId),
        inArray(mission.waitKey, keys),
        inArray(mission.status, ["active", "waiting"])
      )
    );
  return rows.filter(
    (row): row is { id: string; runId: string | null; waitKey: string } =>
      row.waitKey !== null
  );
}

// Links a mission to the plan it works through.
export async function setMissionPlanId(
  missionId: string,
  planId: string
): Promise<void> {
  await db
    .update(mission)
    .set({ planId, updatedAt: new Date() })
    .where(eq(mission.id, missionId));
}

// Claims the run id for a mission that has none yet. Returns false when another start
// already claimed it, so a retried start does nothing.
export async function claimRunId(id: string, runId: string): Promise<boolean> {
  const rows = await db
    .update(mission)
    .set({ runId, updatedAt: new Date() })
    .where(and(eq(mission.id, id), isNull(mission.runId)))
    .returning({ id: mission.id });
  return rows.length > 0;
}

// Active missions with a run, and the time of their last recorded progress. The
// watchdog reads this to find missions that have stopped moving.
// How many "started" events this run wrote, and how many older ones carry no run id
// (written before runs recorded their run id). A run with none is one that never began.
export async function runStartState(
  missionId: string,
  runId: string
): Promise<{ legacyStarts: number; ownStarts: number }> {
  const [row] = await db
    .select({
      legacy: sql<number>`count(*) filter (where ${missionEvent.data}->>'runId' is null)::int`,
      own: sql<number>`count(*) filter (where ${missionEvent.data}->>'runId' = ${runId})::int`,
    })
    .from(missionEvent)
    .where(
      and(
        eq(missionEvent.missionId, missionId),
        eq(missionEvent.kind, "started")
      )
    );
  return {
    legacyStarts: Number(row?.legacy ?? 0),
    ownStarts: Number(row?.own ?? 0),
  };
}

// Replaces a run id that never began. Only one caller can win, because the run id
// it expects must still be the one saved.
export async function claimRunRestart(
  id: string,
  fromRunId: string,
  toRunId: string,
  now: Date
): Promise<boolean> {
  const rows = await db
    .update(mission)
    .set({ runId: toRunId, updatedAt: now })
    .where(
      and(
        eq(mission.id, id),
        eq(mission.runId, fromRunId),
        eq(mission.status, "active")
      )
    )
    .returning({ id: mission.id });
  return rows.length > 0;
}

export function listMissionsForWatchdog(limit = 500) {
  const lastEventAt = sql<Date | null>`(
    select ${missionEvent.createdAt}
    from ${missionEvent}
    where ${missionEvent.missionId} = ${mission.id}
    order by ${missionEvent.createdAt} desc
    limit 1
  )`;
  return db
    .select({
      createdAt: mission.createdAt,
      cycles: mission.cycles,
      id: mission.id,
      lastEventAt,
      rules: mission.rules,
      runId: mission.runId,
      stallNotifiedAt: mission.stallNotifiedAt,
      startAt: mission.startAt,
      status: mission.status,
      title: mission.title,
      updatedAt: mission.updatedAt,
      userId: mission.userId,
      waitKey: mission.waitKey,
    })
    .from(mission)
    .where(and(eq(mission.status, "active"), isNotNull(mission.runId)))
    .limit(limit);
}

export async function markStallNotified(id: string, at: Date): Promise<void> {
  await db
    .update(mission)
    .set({ stallNotifiedAt: at })
    .where(eq(mission.id, id));
}

export async function setPlanStallCount(
  id: string,
  count: number
): Promise<void> {
  await db
    .update(mission)
    .set({ planStallCount: count })
    .where(eq(mission.id, id));
}

export async function getCycleBilling(
  missionId: string,
  cycle: number,
  attempt: number
) {
  const [row] = await db
    .select()
    .from(missionCycleBilling)
    .where(
      and(
        eq(missionCycleBilling.missionId, missionId),
        eq(missionCycleBilling.cycle, cycle),
        eq(missionCycleBilling.attempt, attempt)
      )
    )
    .limit(1);
  return row;
}

// Takes the billing row before any credit moves. A retry finds the same row.
export async function claimCycleBilling(input: {
  attempt: number;
  cycle: number;
  missionId: string;
}) {
  await db
    .insert(missionCycleBilling)
    .values({
      attempt: input.attempt,
      cycle: input.cycle,
      missionId: input.missionId,
    })
    .onConflictDoNothing({
      target: [
        missionCycleBilling.missionId,
        missionCycleBilling.cycle,
        missionCycleBilling.attempt,
      ],
    });
  const row = await getCycleBilling(
    input.missionId,
    input.cycle,
    input.attempt
  );
  if (!row) {
    throw new Error("Could not claim cycle billing.");
  }
  return row;
}

export async function markCycleReserved(input: {
  attempt: number;
  cycle: number;
  missionId: string;
  periodStart: Date;
  reserved: number;
}) {
  await db
    .update(missionCycleBilling)
    .set({
      periodStart: input.periodStart,
      reserved: input.reserved,
    })
    .where(
      and(
        eq(missionCycleBilling.missionId, input.missionId),
        eq(missionCycleBilling.cycle, input.cycle),
        eq(missionCycleBilling.attempt, input.attempt),
        eq(missionCycleBilling.reserved, 0)
      )
    );
}

export async function markCycleCharged(input: {
  attempt: number;
  cycle: number;
  missionId: string;
}) {
  const rows = await db
    .update(missionCycleBilling)
    .set({ charged: true })
    .where(
      and(
        eq(missionCycleBilling.missionId, input.missionId),
        eq(missionCycleBilling.cycle, input.cycle),
        eq(missionCycleBilling.attempt, input.attempt),
        eq(missionCycleBilling.charged, false)
      )
    )
    .returning({ id: missionCycleBilling.id });
  return rows.length > 0;
}

export async function markCycleUsageRecorded(input: {
  attempt: number;
  cycle: number;
  missionId: string;
}) {
  const rows = await db
    .update(missionCycleBilling)
    .set({ usageRecorded: true })
    .where(
      and(
        eq(missionCycleBilling.missionId, input.missionId),
        eq(missionCycleBilling.cycle, input.cycle),
        eq(missionCycleBilling.attempt, input.attempt),
        eq(missionCycleBilling.usageRecorded, false)
      )
    )
    .returning({ id: missionCycleBilling.id });
  return rows.length > 0;
}

export async function markCycleReleased(input: {
  attempt: number;
  cycle: number;
  missionId: string;
}) {
  const rows = await db
    .update(missionCycleBilling)
    .set({ released: true, reserved: 0 })
    .where(
      and(
        eq(missionCycleBilling.missionId, input.missionId),
        eq(missionCycleBilling.cycle, input.cycle),
        eq(missionCycleBilling.attempt, input.attempt),
        eq(missionCycleBilling.released, false),
        eq(missionCycleBilling.charged, false)
      )
    )
    .returning({ id: missionCycleBilling.id });
  return rows.length > 0;
}
