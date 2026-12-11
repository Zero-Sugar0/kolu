import "server-only";

import { and, count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { interactionFollowup, meeting, voiceCall } from "@/lib/db/schema";
import type { FollowupPlan } from "@/lib/followups/plan";
import {
  checkNote,
  FOLLOWUP_PAGE_SIZE,
  FOLLOWUP_STATE_LABEL,
  type FollowupItemView,
  type FollowupState,
  followupItems,
  followupState,
} from "@/lib/followups/view";

export type FollowupRowView = {
  createdAt: string;
  // A short line that says what the follow-up is about, such as "Meeting" or "Outbound call · Medicine check".
  label: string;
  // Items done so far, and the total. Zero total while the plan is still being made.
  itemsDone: number;
  itemsTotal: number;
  key: string;
  state: FollowupState;
  stateLabel: string;
  updatedAt: string;
};

export type FollowupDetailView = FollowupRowView & {
  // The owner-facing line for a follow-up that needs a person to look at it.
  checkNote: string | null;
  // The agent's plain summary of what was agreed. Null until the plan is made.
  summary: string | null;
  items: FollowupItemView[];
  // The stored error for a failed follow-up.
  error: string | null;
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

// Labels for the meetings and calls on this page, read in one query each.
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
      .select({ id: meeting.id })
      .from(meeting)
      .where(and(inArray(meeting.id, meetingIds), eq(meeting.userId, userId)));
    for (const row of rows) {
      labels.set(`meeting:${row.id}`, "Meeting");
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

function rowView(
  row: {
    createdAt: Date;
    error: string | null;
    key: string;
    plan: unknown;
    status: string;
    updatedAt: Date;
    completedSteps: number[];
    startedSteps: number[];
  },
  label: string
): FollowupRowView {
  const state = followupState({ error: row.error, status: row.status });
  const items = followupItems({
    completed: row.completedSteps,
    plan: (row.plan as FollowupPlan | null) ?? null,
    started: row.startedSteps,
  });
  return {
    createdAt: row.createdAt.toISOString(),
    itemsDone: items.filter((item) => item.state === "done").length,
    itemsTotal: items.length,
    key: row.key,
    label,
    state,
    stateLabel: FOLLOWUP_STATE_LABEL[state],
    updatedAt: row.updatedAt.toISOString(),
  };
}

// One page of the owner's follow-ups, newest first, plus the selected one in full.
// Only the rows on this page are read, so long histories stay fast.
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
  const rows = pageRows.map((row) =>
    rowView(row, labels.get(row.key) ?? "Conversation")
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
      const base = rowView(row, detailLabels.get(row.key) ?? "Conversation");
      const plan = (row.plan as FollowupPlan | null) ?? null;
      selected = {
        ...base,
        checkNote: checkNote(row.error, base.state),
        error: row.error,
        items: followupItems({
          completed: row.completedSteps,
          plan,
          started: row.startedSteps,
        }),
        summary: plan?.summary ?? null,
      };
    }
  }

  return { page, pageCount, rows, selected, total };
}
