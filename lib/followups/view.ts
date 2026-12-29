import { unconfirmedSteps } from "@/lib/followups/lease";
import type { FollowupPlan, FollowupStep } from "@/lib/followups/plan";
import { planSteps } from "@/lib/followups/plan";

// Display rules for the follow-ups tab. Pure, so they can be tested without the
// database or the page.

export const FOLLOWUP_PAGE_SIZE = 10;

export const UNCONFIRMED_PREFIX = "Could not confirm";

export type FollowupState = "waiting" | "working" | "done" | "check" | "failed";

export const FOLLOWUP_STATE_LABEL: Record<FollowupState, string> = {
  check: "Needs your check",
  done: "Done",
  failed: "Failed",
  waiting: "Waiting",
  working: "Working on it",
};

// Whole-follow-up state, from the stored status and error.
export function followupState(input: {
  error: string | null;
  status: string;
}): FollowupState {
  if (input.status === "failed") {
    return "failed";
  }
  if (input.status === "running") {
    return "working";
  }
  if (input.status === "queued") {
    return "waiting";
  }
  if (input.error?.startsWith(UNCONFIRMED_PREFIX)) {
    return "check";
  }
  return "done";
}

// Live updates are only worth polling while something can still change.
export function needsLiveRefresh(states: FollowupState[]): boolean {
  return states.some((state) => state === "waiting" || state === "working");
}

export type ItemState = "waiting" | "working" | "done" | "check";

export type FollowupItemView = {
  index: number;
  kind: string;
  state: ItemState;
  title: string;
  where: { href: string; label: string } | null;
};

export type LinkedWork = {
  approvalStatus?: string | null;
  calendarStatus?: string | null;
  missionStatus?: string | null;
  taskStatus?: string | null;
};

function kindOf(step: FollowupStep): {
  kind: string;
  where: FollowupItemView["where"];
} {
  switch (step.type) {
    case "task":
      return {
        kind: "Task",
        where: { href: "/workbook?tab=tasks", label: "Open in Tasks" },
      };
    case "quick":
      return {
        kind: "Quick action",
        where: { href: "/missions", label: "See in Missions" },
      };
    case "mission":
      return {
        kind: "Mission",
        where: { href: "/missions", label: "See in Missions" },
      };
    case "calendar":
      return {
        kind: "Calendar",
        where: { href: "/workbook?tab=calendar", label: "Open in Calendar" },
      };
    case "approval":
      return {
        kind: "Waiting for approval",
        where: { href: "/missions", label: "Review in Missions" },
      };
    default:
      return { kind: "Item", where: null };
  }
}

function titleOf(step: FollowupStep): string {
  return step.type === "approval" ? step.summary : step.title;
}

function workFinished(
  step: FollowupStep,
  linked: LinkedWork | undefined
): boolean {
  if (!linked) {
    return false;
  }
  if (step.type === "task") {
    return linked.taskStatus === "done" || linked.taskStatus === "cancelled";
  }
  if (step.type === "quick" || step.type === "mission") {
    return (
      linked.missionStatus === "completed" ||
      linked.missionStatus === "stopped" ||
      linked.missionStatus === "failed"
    );
  }
  if (step.type === "calendar") {
    return (
      linked.calendarStatus === "active" ||
      linked.calendarStatus === "cancelled"
    );
  }
  if (step.type === "approval") {
    return (
      linked.approvalStatus === "approved" ||
      linked.approvalStatus === "rejected" ||
      linked.approvalStatus === "expired" ||
      linked.approvalStatus === "sent"
    );
  }
  return false;
}

// The items of one follow-up, in order, each with its state. Until a plan exists the
// list is empty, and the tab says the plan is still being made.
// An item is done only when the underlying task, mission, calendar event or
// approval is actually finished, not when the follow-up merely created it.
export function followupItems(input: {
  completed: number[];
  linked?: Record<number, LinkedWork>;
  plan: FollowupPlan | null;
  started: number[];
}): FollowupItemView[] {
  if (!input.plan) {
    return [];
  }
  const steps = planSteps(input.plan);
  const completed = new Set(input.completed);
  const needsCheck = new Set(
    unconfirmedSteps(input.started, input.completed).filter(
      (index) => steps[index]?.type !== "task"
    )
  );
  const started = new Set(input.started);

  return steps.map((step) => {
    const { kind, where } = kindOf(step);
    let state: ItemState = "waiting";
    const linked = input.linked?.[step.index];
    if (linked) {
      state = workFinished(step, linked) ? "done" : "working";
    } else if (completed.has(step.index)) {
      // Older rows have no linked ids. Keep the previous created-means-done
      // reading only when nothing newer is stored.
      state = "done";
    } else if (needsCheck.has(step.index)) {
      state = "check";
    } else if (started.has(step.index)) {
      state = "working";
    }
    return { index: step.index, kind, state, title: titleOf(step), where };
  });
}

// The owner-facing line for a follow-up that needs a person to look at it.
export function checkNote(
  error: string | null,
  state: FollowupState
): string | null {
  return state === "check" && error ? error : null;
}

export function skipReason(
  error: string | null,
  state: FollowupState
): string | null {
  if (state !== "done" || !error || error.startsWith(UNCONFIRMED_PREFIX)) {
    return null;
  }
  return error;
}
