import "server-only";

import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  calendarEvent,
  interactionFollowup,
  meeting,
  mission,
  missionApproval,
  task,
  voiceCall,
} from "@/lib/db/schema";
import { loadMeetingCalendarAttendees } from "@/lib/followups/calendar-attendees";
import { listCommitments, saveCommitments } from "@/lib/followups/commitments";
import { contactNeedsVerifiedEmail } from "@/lib/followups/contact-rules";
import { listInteractionContacts } from "@/lib/followups/contacts";
import {
  assignCommitmentKeys,
  type FollowupOutcome,
  type FollowupPlan,
  followupPlanSchema,
  planSteps,
} from "@/lib/followups/plan";
import { parseFollowupKey } from "@/lib/followups/rules";
import {
  checkNote,
  FOLLOWUP_PAGE_SIZE,
  FOLLOWUP_STATE_LABEL,
  type FollowupItemView,
  type FollowupState,
  followupItems,
  followupState,
  type LinkedWork,
  skipReason,
} from "@/lib/followups/view";

export type FollowupCommitmentView = {
  assignee: string | null;
  assigneeType: string;
  description: string;
  dueAt: string | null;
  key: string;
  status: string;
};

export type FollowupRowView = {
  createdAt: string;
  itemsDone: number;
  itemsTotal: number;
  key: string;
  label: string;
  loopStage: string | null;
  state: FollowupState;
  stateLabel: string;
  updatedAt: string;
};

export type FollowupDetailView = FollowupRowView & {
  checkNote: string | null;
  commitments: FollowupCommitmentView[];
  decisions: string[];
  error: string | null;
  items: FollowupItemView[];
  outcome: FollowupOutcome | null;
  recap: { body: string; subject: string } | null;
  recapApprovalMode: string | null;
  recapApprovalReason: string | null;
  recapApprovedBy: string | null;
  recapStatus: string | null;
  skipReason: string | null;
  summary: string | null;
  needsVerifiedEmail: boolean;
  suggestedEmails?: { email: string; name: string | null }[];
  unresolvedParticipants: string[];
};

export type FollowupsTabData = {
  page: number;
  pageCount: number;
  rows: FollowupRowView[];
  selected: FollowupDetailView | null;
  total: number;
};

function subjectOf(
  key: string
): { id: string; kind: "meeting" | "call" } | null {
  const [kind, id] = key.split(":");
  if ((kind === "meeting" || kind === "call") && id) {
    return { id, kind };
  }
  return null;
}

function parsePlan(value: unknown): FollowupPlan | null {
  if (!value) {
    return null;
  }
  const parsed = followupPlanSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

async function labelsFor(
  userId: string,
  keys: string[]
): Promise<Map<string, string>> {
  const labels = new Map<string, string>();
  const meetingIds = keys
    .map(subjectOf)
    .filter((s): s is { id: string; kind: "meeting" } => s?.kind === "meeting")
    .map((s) => s.id);
  const callIds = keys
    .map(subjectOf)
    .filter((s): s is { id: string; kind: "call" } => s?.kind === "call")
    .map((s) => s.id);

  if (meetingIds.length > 0) {
    const rows = await db
      .select({ id: meeting.id, purpose: meeting.purpose })
      .from(meeting)
      .where(and(inArray(meeting.id, meetingIds), eq(meeting.userId, userId)));
    for (const row of rows) {
      labels.set(
        `meeting:${row.id}`,
        row.purpose ? `Meeting · ${row.purpose}` : "Meeting"
      );
    }
  }
  if (callIds.length > 0) {
    const rows = await db
      .select({
        direction: voiceCall.direction,
        id: voiceCall.id,
        purpose: voiceCall.purpose,
      })
      .from(voiceCall)
      .where(and(inArray(voiceCall.id, callIds), eq(voiceCall.userId, userId)));
    for (const row of rows) {
      const way =
        row.direction === "inbound" ? "Inbound call" : "Outbound call";
      labels.set(
        `call:${row.id}`,
        row.purpose ? `${way} · ${row.purpose}` : way
      );
    }
  }
  return labels;
}

async function linkedWorkFor(
  userId: string,
  followupKeyValue: string,
  plan: FollowupPlan | null
): Promise<Record<number, LinkedWork>> {
  if (!plan) {
    return {};
  }
  const keyed = await persistCommitmentKeys(userId, followupKeyValue, plan);
  const commitments = await listCommitments(userId, followupKeyValue);
  const taskIds = commitments
    .map((row) => row.taskId)
    .filter((id): id is string => Boolean(id));
  const missionIds = commitments
    .map((row) => row.missionId)
    .filter((id): id is string => Boolean(id));
  const approvalIds = commitments
    .map((row) => row.approvalId)
    .filter((id): id is string => Boolean(id));
  const calendarIds = commitments
    .map((row) => row.calendarEventId)
    .filter((id): id is string => Boolean(id));

  const [tasks, missions, approvals, events] = await Promise.all([
    taskIds.length
      ? db
          .select({ id: task.id, status: task.status })
          .from(task)
          .where(and(eq(task.userId, userId), inArray(task.id, taskIds)))
      : Promise.resolve([]),
    missionIds.length
      ? db
          .select({ id: mission.id, status: mission.status })
          .from(mission)
          .where(
            and(eq(mission.userId, userId), inArray(mission.id, missionIds))
          )
      : Promise.resolve([]),
    approvalIds.length
      ? db
          .select({ id: missionApproval.id, status: missionApproval.status })
          .from(missionApproval)
          .where(
            and(
              eq(missionApproval.userId, userId),
              inArray(missionApproval.id, approvalIds)
            )
          )
      : Promise.resolve([]),
    calendarIds.length
      ? db
          .select({
            id: calendarEvent.id,
            startsAt: calendarEvent.startsAt,
            status: calendarEvent.status,
          })
          .from(calendarEvent)
          .where(
            and(
              eq(calendarEvent.userId, userId),
              inArray(calendarEvent.id, calendarIds)
            )
          )
      : Promise.resolve([]),
  ]);

  const taskStatus = new Map(tasks.map((row) => [row.id, row.status]));
  const missionStatus = new Map(missions.map((row) => [row.id, row.status]));
  const approvalStatus = new Map(approvals.map((row) => [row.id, row.status]));
  const calendarStatus = new Map(events.map((row) => [row.id, row.status]));
  const steps = planSteps(keyed, { sourceKey: followupKeyValue });
  const linked: Record<number, LinkedWork> = {};
  const used = new Set<string>();
  for (const step of steps) {
    const match =
      commitments.find((row) => step.commitmentKeys.includes(row.key)) ??
      (step.commitmentKeys.length === 0
        ? commitments.find((row) => {
            if (used.has(row.id)) {
              return false;
            }
            if (step.type === "task") {
              return Boolean(row.taskId);
            }
            if (step.type === "quick" || step.type === "mission") {
              return Boolean(row.missionId);
            }
            if (step.type === "approval") {
              return Boolean(row.approvalId);
            }
            if (step.type === "calendar") {
              return Boolean(row.calendarEventId);
            }
            return false;
          })
        : undefined);
    if (!match) {
      continue;
    }
    used.add(match.id);
    linked[step.index] = {
      approvalStatus: match.approvalId
        ? (approvalStatus.get(match.approvalId) ?? null)
        : null,
      calendarStartsAt: match.calendarEventId
        ? (events.find((event) => event.id === match.calendarEventId)
            ?.startsAt ?? null)
        : null,
      calendarStatus: match.calendarEventId
        ? (calendarStatus.get(match.calendarEventId) ?? null)
        : null,
      missionStatus: match.missionId
        ? (missionStatus.get(match.missionId) ?? null)
        : null,
      taskStatus: match.taskId ? (taskStatus.get(match.taskId) ?? null) : null,
    };
  }
  return linked;
}

async function persistCommitmentKeys(
  userId: string,
  followupKeyValue: string,
  plan: FollowupPlan
): Promise<FollowupPlan> {
  if (plan.items.every((item) => item.commitmentKey)) {
    return plan;
  }
  const keyed = assignCommitmentKeys(plan, followupKeyValue);
  const source = parseFollowupKey(followupKeyValue);
  try {
    const updated = await db
      .update(interactionFollowup)
      .set({ plan: keyed })
      .where(
        and(
          eq(interactionFollowup.key, followupKeyValue),
          eq(interactionFollowup.userId, userId),
          sql`${interactionFollowup.plan}::text = ${JSON.stringify(plan)}`
        )
      )
      .returning({ key: interactionFollowup.key });
    if (updated.length > 0 && source) {
      await saveCommitments({
        commitments: keyed.commitments,
        source,
        userId,
      });
    }
  } catch {
    return keyed;
  }
  return keyed;
}

async function rowView(
  userId: string,
  row: {
    completedSteps: number[];
    createdAt: Date;
    error: string | null;
    key: string;
    loopStage?: string | null;
    plan: unknown;
    startedSteps: number[];
    status: string;
    updatedAt: Date;
  },
  label: string
): Promise<FollowupRowView> {
  const state = followupState({ error: row.error, status: row.status });
  const plan = parsePlan(row.plan);
  const keyed = plan
    ? await persistCommitmentKeys(userId, row.key, plan)
    : null;
  const items = followupItems({
    completed: row.completedSteps,
    linked: await linkedWorkFor(userId, row.key, keyed),
    plan: keyed,
    started: row.startedSteps,
  });
  return {
    createdAt: row.createdAt.toISOString(),
    itemsDone: items.filter((item) => item.state === "done").length,
    itemsTotal: items.length,
    key: row.key,
    label,
    loopStage: row.loopStage ?? null,
    state,
    stateLabel: FOLLOWUP_STATE_LABEL[state],
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function loadFollowupsTab(input: {
  page: number;
  selectedKey: string | null;
  userId: string;
}): Promise<FollowupsTabData> {
  const [{ total }] = await db
    .select({ total: count() })
    .from(interactionFollowup)
    .where(eq(interactionFollowup.userId, input.userId));
  const pageCount = Math.max(1, Math.ceil(total / FOLLOWUP_PAGE_SIZE));
  const page = Math.min(Math.max(input.page, 1), pageCount);

  const pageRows = await db
    .select()
    .from(interactionFollowup)
    .where(eq(interactionFollowup.userId, input.userId))
    .orderBy(desc(interactionFollowup.createdAt))
    .limit(FOLLOWUP_PAGE_SIZE)
    .offset((page - 1) * FOLLOWUP_PAGE_SIZE);

  const labels = await labelsFor(
    input.userId,
    pageRows.map((row) => row.key)
  );
  const rows = await Promise.all(
    pageRows.map((row) =>
      rowView(row.userId, row, labels.get(row.key) ?? "Conversation")
    )
  );

  let selected: FollowupDetailView | null = null;
  if (input.selectedKey) {
    const [row] = await db
      .select()
      .from(interactionFollowup)
      .where(
        and(
          eq(interactionFollowup.key, input.selectedKey),
          eq(interactionFollowup.userId, input.userId)
        )
      )
      .limit(1);
    if (row) {
      const detailLabels = await labelsFor(input.userId, [row.key]);
      const plan = parsePlan(row.plan);
      const keyed = plan
        ? await persistCommitmentKeys(input.userId, row.key, plan)
        : null;
      const base = await rowView(
        row.userId,
        row,
        detailLabels.get(row.key) ?? "Conversation"
      );
      const commitments = await listCommitments(input.userId, row.key);
      const contacts = await listInteractionContacts(input.userId, row.key);
      const subject = subjectOf(row.key);
      const suggestedEmails =
        subject?.kind === "meeting"
          ? await loadMeetingCalendarAttendees({
              meetingId: subject.id,
              userId: input.userId,
            })
          : [];
      selected = {
        ...base,
        checkNote: checkNote(row.error, base.state),
        commitments: commitments.map((item) => ({
          assignee: item.assignee,
          assigneeType: item.assigneeType,
          description: item.description,
          dueAt: item.dueAt?.toISOString() ?? null,
          key: item.key,
          status: item.status,
        })),
        decisions: row.decisions ?? keyed?.decisions ?? [],
        error: row.error,
        items: followupItems({
          completed: row.completedSteps,
          linked: await linkedWorkFor(input.userId, row.key, keyed),
          plan: keyed,
          started: row.startedSteps,
        }),
        needsVerifiedEmail: contacts.some((person) =>
          contactNeedsVerifiedEmail(person)
        ),
        outcome: row.outcome ?? keyed?.outcome ?? null,
        recap: row.recap ?? keyed?.recap ?? null,
        recapApprovalMode: row.recapApprovalMode,
        recapApprovalReason: row.recapApprovalReason,
        recapApprovedBy: row.recapApprovedBy,
        recapStatus: row.recapStatus,
        skipReason: skipReason(row.error, base.state),
        suggestedEmails,
        summary: keyed?.summary ?? null,
        unresolvedParticipants: row.unresolvedParticipants ?? [],
      };
    }
  }

  return { page, pageCount, rows, selected, total };
}
