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

export type ItemState =
  | "waiting"
  | "working"
  | "done"
  | "check"
  | "failed"
  | "owner"
  | "rejected"
  | "expired";

export type FollowupItemView = {
  index: number;
  kind: string;
  reason: string | null;
  state: ItemState;
  title: string;
  where: { href: string; label: string } | null;
};

export type LinkedWork = {
  approvalStatus?: string | null;
  calendarStartsAt?: Date | string | null;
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

export function linkedItemState(
  step: FollowupStep,
  linked: LinkedWork | undefined,
  now = new Date()
): { reason: string | null; state: ItemState } {
  if (!linked) {
    return { reason: null, state: "waiting" };
  }
  if (step.type === "task") {
    if (linked.taskStatus === "done" || linked.taskStatus === "cancelled") {
      return { reason: null, state: "done" };
    }
    return { reason: null, state: "working" };
  }
  if (step.type === "quick" || step.type === "mission") {
    if (linked.missionStatus === "completed") {
      return { reason: null, state: "done" };
    }
    if (
      linked.missionStatus === "failed" ||
      linked.missionStatus === "stopped"
    ) {
      return {
        reason: `The mission ${linked.missionStatus}.`,
        state: "failed",
      };
    }
    return { reason: null, state: "working" };
  }
  if (step.type === "calendar") {
    if (linked.calendarStatus === "cancelled") {
      return { reason: null, state: "done" };
    }
    const startsAt = linked.calendarStartsAt
      ? new Date(linked.calendarStartsAt)
      : null;
    if (startsAt && startsAt.getTime() <= now.getTime()) {
      return { reason: null, state: "done" };
    }
    return { reason: null, state: "working" };
  }
  if (step.type === "approval") {
    if (linked.approvalStatus === "sent") {
      return { reason: "Sent.", state: "done" };
    }
    if (linked.approvalStatus === "failed") {
      return { reason: "Send failed.", state: "failed" };
    }
    if (linked.approvalStatus === "unknown") {
      return {
        reason: "Send result unknown. It was not repeated.",
        state: "check",
      };
    }
    if (linked.approvalStatus === "pending") {
      return { reason: "Awaiting approval.", state: "working" };
    }
    if (linked.approvalStatus === "rejected") {
      return { reason: "Rejected.", state: "rejected" };
    }
    if (linked.approvalStatus === "expired") {
      return { reason: "Expired.", state: "expired" };
    }
    if (linked.approvalStatus === "approved") {
      return {
        reason: "Approved. Sending if a mail app is connected.",
        state: "owner",
      };
    }
    return { reason: null, state: "working" };
  }
  return { reason: null, state: "waiting" };
}

// The items of one follow-up, in order, each with its state. Until a plan exists the
// list is empty, and the tab says the plan is still being made.
// An item is done only when the underlying work is actually finished.
export function followupItems(input: {
  completed: number[];
  linked?: Record<number, LinkedWork>;
  now?: Date;
  plan: FollowupPlan | null;
  started: number[];
}): FollowupItemView[] {
  if (!input.plan) {
    return [];
  }
  const steps = planSteps(input.plan);
  const needsCheck = new Set(
    unconfirmedSteps(input.started, input.completed).filter(
      (index) => steps[index]?.type !== "task"
    )
  );
  const started = new Set(input.started);

  return steps.map((step) => {
    const { kind, where } = kindOf(step);
    const linked = input.linked?.[step.index];
    let state: ItemState = "waiting";
    let reason: string | null = null;
    if (linked) {
      ({ reason, state } = linkedItemState(step, linked, input.now));
    } else if (needsCheck.has(step.index)) {
      state = "check";
    } else if (started.has(step.index)) {
      state = "working";
    }
    return {
      index: step.index,
      kind,
      reason,
      state,
      title: titleOf(step),
      where,
    };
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
  if (!error || error.startsWith(UNCONFIRMED_PREFIX)) {
    return null;
  }
  if (state === "waiting" || state === "working" || state === "done") {
    return error;
  }
  return null;
}
