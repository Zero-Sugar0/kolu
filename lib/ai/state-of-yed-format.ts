import type { ApprovalMode } from "@/lib/decisions/types";

export type StateOfYedInput = {
  approvalMode?: ApprovalMode | null;
  connectedApps?: string[] | null;
  creditsLeftPercent?: number | null;
  openMissions?: number | null;
  openPlans?: number | null;
  openTasks?: number | null;
};

const MODE_LINE: Record<ApprovalMode, string> = {
  always_ask:
    "always_ask: payments, deletions, calls, meeting joins and outbound sends wait for the owner. Research, reading and notifying the owner run freely.",
  approve_for_me:
    "approve_for_me: Jev may approve a routine gated action; critical actions and an uncertain check still ask. Research, reading and notifying the owner run freely.",
  auto: "auto: gated actions run when the injection guard is clear; an uncertain check holds them. Research, reading and notifying the owner run freely.",
};

export function formatAppName(slug: string): string {
  return slug
    .split(/[-_]/)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function estimateTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.ceil(Math.max(text.length / 4, words * 1.3));
}

// Compact self-awareness block. Missing parts are omitted so a load failure
// never breaks the turn.
export function formatStateOfYed(input: StateOfYedInput): string {
  const lines = ["State of Yed:"];
  if (input.approvalMode && input.approvalMode in MODE_LINE) {
    const mode = input.approvalMode;
    lines.push(`Approval mode: ${MODE_LINE[mode]}`);
  }
  if (input.connectedApps) {
    const names = input.connectedApps
      .map((name) => name.trim())
      .filter((name) => name.length > 0)
      .slice(0, 12);
    lines.push(
      names.length > 0
        ? `Connected apps: ${names.join(", ")}.`
        : "Connected apps: none."
    );
  }
  const counts: string[] = [];
  if (typeof input.openTasks === "number") {
    counts.push(
      `${input.openTasks} ${input.openTasks === 1 ? "task" : "tasks"}`
    );
  }
  if (typeof input.openPlans === "number") {
    counts.push(
      `${input.openPlans} ${input.openPlans === 1 ? "plan" : "plans"}`
    );
  }
  if (typeof input.openMissions === "number") {
    counts.push(
      `${input.openMissions} ${input.openMissions === 1 ? "mission" : "missions"}`
    );
  }
  if (counts.length > 0) {
    lines.push(`Open work: ${counts.join(", ")}.`);
  }
  if (typeof input.creditsLeftPercent === "number") {
    const pct = Math.max(
      0,
      Math.min(100, Math.round(input.creditsLeftPercent))
    );
    lines.push(`Credits left: ${pct}%.`);
  }
  return lines.length > 1 ? lines.join("\n") : "";
}
