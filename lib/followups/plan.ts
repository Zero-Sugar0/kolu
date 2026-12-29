import { z } from "zod";

// What the agent reads from a finished meeting or call, and what it returns. Pure, so
// the rules can be tested without the model or the database.

export const FOLLOWUP_MAX_ITEMS = 10;
export const FOLLOWUP_MAX_DECISIONS = 12;
export const FOLLOWUP_MAX_COMMITMENTS = 12;

const itemSchema = z.object({
  // "call" for a phone follow-up, "message" for anything written.
  channel: z.enum(["message", "call"]).nullable(),
  // Filled after extraction so execution can link the exact commitment.
  commitmentKey: z.string().trim().max(200).optional(),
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

export const followupRecapSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  subject: z.string().trim().min(1).max(200),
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
  // Plain recap for participants, drafted in the same extraction call.
  recap: followupRecapSchema.nullable().default(null),
  // Two or three plain sentences of what was agreed, for the owner.
  summary: z.string().trim().min(1).max(800),
});

export type FollowupPlan = z.infer<typeof followupPlanSchema>;
export type FollowupPlanItem = FollowupPlan["items"][number];
export type FollowupCommitmentPlan = FollowupPlan["commitments"][number];
export type FollowupOutcome = FollowupPlan["outcome"];
export type FollowupRecap = NonNullable<FollowupPlan["recap"]>;

export type FollowupStep =
  | {
      assignee: string | null;
      commitmentKeys: string[];
      description: string;
      dueAt: string | null;
      index: number;
      title: string;
      type: "task";
    }
  | {
      commitmentKeys: string[];
      goal: string;
      index: number;
      title: string;
      type: "mission";
    }
  // One grouped run for every immediate agent item from this interaction.
  | {
      commitmentKeys: string[];
      goal: string;
      index: number;
      title: string;
      type: "quick";
    }
  | {
      commitmentKeys: string[];
      index: number;
      notes: string;
      startsAt: string;
      title: string;
      type: "calendar";
    }
  | {
      action: "send_followup" | "place_call";
      commitmentKeys: string[];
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
    const commitmentKeys = item.commitmentKey ? [item.commitmentKey] : [];
    if (item.kind === "calendar" && item.dueAt) {
      steps.push({
        commitmentKeys,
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
        commitmentKeys,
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
      commitmentKeys,
      description: [details, note].filter(Boolean).join(" "),
      dueAt: item.dueAt,
      index: steps.length,
      title: item.title,
      type: "task",
    });
  }

  if (quick.length > 0) {
    steps.push({
      commitmentKeys: quick
        .map((item) => item.commitmentKey)
        .filter((key): key is string => Boolean(key)),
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
      commitmentKeys: missions
        .map((item) => item.commitmentKey)
        .filter((key): key is string => Boolean(key)),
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

export function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function titlesMatch(left: string, right: string): boolean {
  const a = normalizeTitle(left);
  const b = normalizeTitle(right);
  if (!(a && b)) {
    return false;
  }
  return a === b;
}

// Drops plan items that already match a task created during the interaction.
export function dedupePlanAgainstTasks(
  plan: FollowupPlan,
  existingTitles: string[]
): FollowupPlan {
  if (existingTitles.length === 0) {
    return plan;
  }
  const taken = (value: string) =>
    existingTitles.some((title) => titlesMatch(title, value));
  return {
    ...plan,
    commitments: plan.commitments.filter((item) => !taken(item.description)),
    items: plan.items.filter((item) => !taken(item.title)),
  };
}

function normalizePrivate(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function privateNeedles(secret: string): string[] {
  const whole = normalizePrivate(secret);
  const sentences = secret
    .split(/[.!?]+/)
    .map((part) => normalizePrivate(part))
    .filter((part) => part.length >= 12);
  return [whole, ...sentences].filter(Boolean);
}

export function textLooksPrivate(
  value: string | null | undefined,
  privateInstructions: string | null | undefined
): boolean {
  const secret = privateInstructions?.trim();
  if (!(value && secret)) {
    return false;
  }
  const haystack = normalizePrivate(value);
  return privateNeedles(secret).some((needle) => haystack.includes(needle));
}

function scrubPrivate(
  value: string | null,
  privateInstructions: string
): string | null {
  if (!value) {
    return value;
  }
  let next = value;
  for (const needle of privateNeedles(privateInstructions)) {
    const pattern = new RegExp(
      needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"),
      "ig"
    );
    next = next.replace(pattern, "").trim();
  }
  return next;
}

// Removes private owner instructions from anything a participant might later see.
export function stripPrivateInstructions(
  plan: FollowupPlan,
  privateInstructions: string | null | undefined
): FollowupPlan {
  const secret = privateInstructions?.trim();
  if (!secret) {
    return plan;
  }
  const scrub = (value: string | null): string | null =>
    scrubPrivate(value, secret);
  const next: FollowupPlan = {
    ...plan,
    commitments: plan.commitments.map((item) => ({
      ...item,
      description: scrub(item.description) || item.description,
      evidenceQuote: scrub(item.evidenceQuote),
    })),
    decisions: plan.decisions.map((item) => scrub(item) ?? "").filter(Boolean),
    items: plan.items.map((item) => ({
      ...item,
      details: scrub(item.details) ?? "",
      draft: scrub(item.draft),
      title: scrub(item.title) || item.title,
    })),
    outcome: {
      ...plan.outcome,
      evidence: scrub(plan.outcome.evidence) ?? "",
      openQuestions: plan.outcome.openQuestions
        .map((item) => scrub(item) ?? "")
        .filter(Boolean),
    },
    recap: plan.recap
      ? {
          body: scrub(plan.recap.body) || "",
          subject: scrub(plan.recap.subject) || "",
        }
      : null,
    summary: scrub(plan.summary) || plan.summary,
  };
  if (next.recap && !(next.recap.body && next.recap.subject)) {
    next.recap = null;
  }
  return planLooksPrivate(next, secret) ? blockPrivateDrafts(next) : next;
}

function blockPrivateDrafts(plan: FollowupPlan): FollowupPlan {
  return {
    ...plan,
    items: plan.items.map((item) =>
      item.kind === "outside_contact" ? { ...item, draft: null } : item
    ),
    recap: null,
  };
}

export function planLooksPrivate(
  plan: FollowupPlan,
  privateInstructions?: string | null
): boolean {
  const blob = JSON.stringify(plan);
  if (/purposeInstructions|private instructions/i.test(blob)) {
    return true;
  }
  if (!privateInstructions?.trim()) {
    return false;
  }
  return (
    textLooksPrivate(plan.summary, privateInstructions) ||
    plan.items.some(
      (item) =>
        textLooksPrivate(item.draft, privateInstructions) ||
        textLooksPrivate(item.details, privateInstructions) ||
        textLooksPrivate(item.title, privateInstructions)
    ) ||
    plan.decisions.some((item) =>
      textLooksPrivate(item, privateInstructions)
    ) ||
    plan.commitments.some(
      (item) =>
        textLooksPrivate(item.description, privateInstructions) ||
        textLooksPrivate(item.evidenceQuote, privateInstructions)
    ) ||
    textLooksPrivate(plan.outcome.evidence, privateInstructions) ||
    textLooksPrivate(plan.recap?.body, privateInstructions) ||
    textLooksPrivate(plan.recap?.subject, privateInstructions)
  );
}

// Gives every plan item a commitment key so execution can link the created row.
export function assignCommitmentKeys(
  plan: FollowupPlan,
  sourceKey: string
): FollowupPlan {
  const commitments =
    plan.commitments.length > 0
      ? [...plan.commitments]
      : plan.items.map((item) => ({
          assignee: item.owner,
          assigneeType:
            item.kind === "quick" || item.kind === "mission"
              ? ("yed" as const)
              : item.kind === "outside_contact"
                ? ("external" as const)
                : ("owner" as const),
          description: item.title,
          dueAt: item.dueAt,
          evidenceQuote: null,
          priority: "medium" as const,
        }));
  const used = new Set<number>();
  const items = plan.items.map((item) => {
    const index = commitments.findIndex(
      (commitment, commitmentIndex) =>
        !used.has(commitmentIndex) &&
        titlesMatch(commitment.description, item.title)
    );
    if (index >= 0) {
      used.add(index);
      return { ...item, commitmentKey: commitmentKey(sourceKey, index) };
    }
    const chosen = commitments.length;
    commitments.push({
      assignee: item.owner,
      assigneeType:
        item.kind === "quick" || item.kind === "mission"
          ? "yed"
          : item.kind === "outside_contact"
            ? "external"
            : "owner",
      description: item.title,
      dueAt: item.dueAt,
      evidenceQuote: null,
      priority: "medium",
    });
    used.add(chosen);
    return { ...item, commitmentKey: commitmentKey(sourceKey, chosen) };
  });
  return { ...plan, commitments, items };
}
