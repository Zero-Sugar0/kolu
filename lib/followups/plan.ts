import { z } from "zod";

// What the agent reads from a finished meeting or call, and what it returns. Pure, so
// the rules can be tested without the model or the database.

export const FOLLOWUP_MAX_ITEMS = 10;
export const FOLLOWUP_MAX_DECISIONS = 12;
export const FOLLOWUP_MAX_COMMITMENTS = 12;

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

export const followupCommitmentSchema = z.object({
  assignee: z.string().trim().max(120).nullable(),
  assigneeType: z.enum(["yed", "owner", "teammate", "external"]),
  description: z.string().trim().min(1).max(400),
  dueAt: z.iso.datetime({ offset: true }).nullable(),
  evidenceQuote: z.string().trim().max(400).nullable(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
});

export const followupOutcomeSchema = z.object({
  evidence: z.string().trim().max(800),
  openQuestions: z.array(z.string().trim().min(1).max(240)).max(8),
  result: z.enum(["achieved", "partial", "not_achieved", "unknown"]),
});

export const followupPlanSchema = z.object({
  commitments: z
    .array(followupCommitmentSchema)
    .max(FOLLOWUP_MAX_COMMITMENTS)
    .default([]),
  decisions: z
    .array(z.string().trim().min(1).max(240))
    .max(FOLLOWUP_MAX_DECISIONS)
    .default([]),
  items: z.array(itemSchema).max(FOLLOWUP_MAX_ITEMS),
  outcome: followupOutcomeSchema.default({
    evidence: "",
    openQuestions: [],
    result: "unknown",
  }),
  // Two or three plain sentences of what was agreed, for the owner.
  summary: z.string().trim().min(1).max(800),
});

export type FollowupPlan = z.infer<typeof followupPlanSchema>;
export type FollowupPlanItem = FollowupPlan["items"][number];
export type FollowupCommitmentPlan = FollowupPlan["commitments"][number];
export type FollowupOutcome = FollowupPlan["outcome"];

export type FollowupStep =
  | {
      assignee: string | null;
      description: string;
      dueAt: string | null;
      index: number;
      title: string;
      type: "task";
    }
  | { goal: string; index: number; title: string; type: "mission" }
  // One grouped run for every immediate agent item from this interaction.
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
// - Immediate agent work is one grouped run. Multi-day work is one tracking mission.
export function planSteps(
  plan: FollowupPlan,
  context?: { purpose?: string | null; sourceKey?: string; summary?: string }
): FollowupStep[] {
  const steps: FollowupStep[] = [];
  const quick: FollowupPlanItem[] = [];
  const missions: FollowupPlanItem[] = [];

  for (const item of plan.items) {
    if (item.kind === "quick") {
      quick.push(item);
      continue;
    }
    if (item.kind === "mission") {
      missions.push(item);
      continue;
    }
    const details = [item.details, ownerLine(item.owner)]
      .filter(Boolean)
      .join(" ");
    if (item.kind === "calendar" && item.dueAt) {
      steps.push({
        index: steps.length,
        notes: details,
        startsAt: item.dueAt,
        title: item.title,
        type: "calendar",
      });
      continue;
    }
    if (item.kind === "outside_contact") {
      const action = item.channel === "call" ? "place_call" : "send_followup";
      steps.push({
        action,
        index: steps.length,
        payload: { contact: item.contact, draft: item.draft },
        summary: outsideSummary(item),
        type: "approval",
      });
      continue;
    }
    const note =
      item.kind === "calendar" ? "No date was stated, so please set one." : "";
    steps.push({
      assignee: item.owner,
      description: [details, note].filter(Boolean).join(" "),
      dueAt: item.dueAt,
      index: steps.length,
      title: item.title,
      type: "task",
    });
  }

  if (quick.length > 0) {
    steps.push({
      goal: groupedGoal({
        items: quick,
        kind: "immediate",
        purpose: context?.purpose,
        sourceKey: context?.sourceKey,
        summary: context?.summary ?? plan.summary,
      }),
      index: steps.length,
      title: "Do the immediate follow-up work",
      type: "quick",
    });
  }
  if (missions.length > 0) {
    steps.push({
      goal: groupedGoal({
        items: missions,
        kind: "tracking",
        purpose: context?.purpose,
        sourceKey: context?.sourceKey,
        summary: context?.summary ?? plan.summary,
      }),
      index: steps.length,
      title: "Track the longer follow-up work",
      type: "mission",
    });
  }
  return steps;
}

function groupedGoal(input: {
  items: FollowupPlanItem[];
  kind: "immediate" | "tracking";
  purpose?: string | null;
  sourceKey?: string;
  summary: string;
}): string {
  const lines = [
    input.sourceKey ? `Source: ${input.sourceKey}.` : null,
    input.purpose ? `Purpose: ${input.purpose}.` : null,
    `Summary: ${input.summary}`,
    input.kind === "immediate"
      ? "Do these items now. Do not contact anyone outside the business. If a send or call is needed, ask the owner first."
      : "Track these items over the coming days. Do not contact anyone outside the business without the owner's approval.",
    ...input.items.map((item, index) => {
      const extra = [item.details, ownerLine(item.owner)]
        .filter(Boolean)
        .join(" ");
      return `${index + 1}. ${item.title}${extra ? ` — ${extra}` : ""}`;
    }),
  ];
  return lines.filter(Boolean).join("\n");
}

function outsideSummary(item: FollowupPlanItem): string {
  const who = item.contact ? ` with ${item.contact}` : "";
  const how = item.channel === "call" ? "Call" : "Message";
  return `${how}${who}: ${item.title}. Nothing is sent until you approve.`;
}

export function commitmentKey(sourceKey: string, index: number): string {
  return `${sourceKey}:${index}`;
}

export function stepObjectKey(sourceKey: string, step: FollowupStep): string {
  return `${sourceKey}:${step.type}:${step.index}`;
}

// Drops plan items that already match a task created during the interaction.
export function dedupePlanAgainstTasks(
  plan: FollowupPlan,
  existingTitles: string[]
): FollowupPlan {
  if (existingTitles.length === 0) {
    return plan;
  }
  const seen = new Set(
    existingTitles.map((title) => title.trim().toLowerCase()).filter(Boolean)
  );
  return {
    ...plan,
    commitments: plan.commitments.filter(
      (item) => !seen.has(item.description.trim().toLowerCase())
    ),
    items: plan.items.filter(
      (item) => !seen.has(item.title.trim().toLowerCase())
    ),
  };
}

const PRIVATE_MARK = /purposeInstructions|private instructions/i;

// Removes private owner instructions from anything a participant might later see.
export function stripPrivateInstructions(
  plan: FollowupPlan,
  privateInstructions: string | null | undefined
): FollowupPlan {
  const secret = privateInstructions?.trim();
  if (!secret) {
    return plan;
  }
  const scrub = (value: string | null): string | null => {
    if (!value) {
      return value;
    }
    return value.includes(secret) ? value.replaceAll(secret, "").trim() : value;
  };
  return {
    ...plan,
    items: plan.items.map((item) => ({
      ...item,
      details: scrub(item.details) ?? "",
      draft: scrub(item.draft),
      title: scrub(item.title) || item.title,
    })),
    summary: scrub(plan.summary) || plan.summary,
  };
}

export function planLooksPrivate(plan: FollowupPlan): boolean {
  return PRIVATE_MARK.test(JSON.stringify(plan));
}
