import { z } from "zod";

// What the agent reads from a finished meeting or call, and what it returns. Pure, so
// the rules can be tested without the model or the database.

export const FOLLOWUP_MAX_ITEMS = 10;

const itemSchema = z.object({
  // "call" for a phone follow-up, "message" for anything written.
  channel: z.enum(["message", "call"]).nullable(),
  // For "outside_contact": who outside the business it concerns.
  contact: z.string().trim().max(200).nullable(),
  // Anything the owner should know about the item, in plain words.
  details: z.string().trim().max(1000),
  // For "outside_contact": the message to send, drafted for the owner's approval.
  draft: z.string().trim().max(2000).nullable(),
  // Only for kind "calendar" and only when a date and time were stated. Otherwise null.
  dueAt: z.iso.datetime({ offset: true }).nullable(),
  kind: z.enum(["quick", "task", "mission", "calendar", "outside_contact"]),
  // Who must do it, only when the conversation names them. Otherwise null.
  owner: z.string().trim().max(120).nullable(),
  title: z.string().trim().min(1).max(200),
});

export const followupPlanSchema = z.object({
  items: z.array(itemSchema).max(FOLLOWUP_MAX_ITEMS),
  // Two or three plain sentences of what was agreed, for the owner.
  summary: z.string().trim().min(1).max(800),
});

export type FollowupPlan = z.infer<typeof followupPlanSchema>;
export type FollowupPlanItem = FollowupPlan["items"][number];

export type FollowupStep =
  | {
      description: string;
      dueAt: string | null;
      index: number;
      title: string;
      type: "task";
    }
  | { goal: string; index: number; title: string; type: "mission" }
  // A one-time action the agent does now, as a mission that runs a single cycle.
  | { goal: string; index: number; title: string; type: "quick" }
  | {
      index: number;
      notes: string;
      startsAt: string;
      title: string;
      type: "calendar";
    }
  | {
      action: "send_followup" | "place_call";
      index: number;
      payload: { contact: string | null; draft: string | null };
      summary: string;
      type: "approval";
    };

function ownerLine(owner: string | null): string {
  return owner ? `Owner: ${owner}.` : "";
}

// Turns the plan into the steps the worker runs, in order.
// The rules that keep the owner in control:
// - An outside contact never becomes a message or a call. It becomes an approval.
// - A calendar item needs a stated date, otherwise it becomes a task.
// - Owner and date appear only when the plan states them.
export function planSteps(plan: FollowupPlan): FollowupStep[] {
  return plan.items.map((item, index): FollowupStep => {
    const details = [item.details, ownerLine(item.owner)]
      .filter(Boolean)
      .join(" ");

    if (item.kind === "quick") {
      return {
        goal: details || item.title,
        index,
        title: item.title,
        type: "quick",
      };
    }
    if (item.kind === "mission") {
      return {
        goal: details || item.title,
        index,
        title: item.title,
        type: "mission",
      };
    }
    if (item.kind === "calendar" && item.dueAt) {
      return {
        index,
        notes: details,
        startsAt: item.dueAt,
        title: item.title,
        type: "calendar",
      };
    }
    if (item.kind === "outside_contact") {
      const action = item.channel === "call" ? "place_call" : "send_followup";
      return {
        action,
        index,
        payload: { contact: item.contact, draft: item.draft },
        summary: outsideSummary(item),
        type: "approval",
      };
    }
    // Plain tasks, and calendar items with no stated date.
    const note =
      item.kind === "calendar" ? "No date was stated, so please set one." : "";
    return {
      description: [details, note].filter(Boolean).join(" "),
      dueAt: item.dueAt,
      index,
      title: item.title,
      type: "task",
    };
  });
}

function outsideSummary(item: FollowupPlanItem): string {
  const who = item.contact ? ` with ${item.contact}` : "";
  const how = item.channel === "call" ? "Call" : "Message";
  return `${how}${who}: ${item.title}. Nothing is sent until you approve.`;
}
