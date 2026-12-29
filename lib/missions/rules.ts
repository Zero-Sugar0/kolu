import { qstashId } from "@/lib/qstash/ids";

// Pure mission rules: status changes, what a mission may do alone, and quotas.
// No server-only imports here, so the tests run under tsx.

export const MISSION_STATUSES = [
  "active",
  "waiting",
  "paused",
  "stopped",
  "completed",
  "failed",
] as const;
export type MissionStatus = (typeof MISSION_STATUSES)[number];

export const TERMINAL_STATUSES: readonly MissionStatus[] = [
  "stopped",
  "completed",
  "failed",
];

// Every kind of action a mission can propose. The class decides who signs off.
export const MISSION_ACTIONS = [
  "research",
  "draft",
  "send_outreach",
  "send_followup",
  "book_meeting",
  "commit_terms",
  "place_call",
  "join_meeting",
  "pay",
  "delete",
  "knowledge_update",
] as const;
export type MissionAction = (typeof MISSION_ACTIONS)[number];

// auto: Yed does it and logs it. ask: runs unless the owner turns asking on.
// confirm: always waits for the owner, even if the owner allowed everything else
// (payments and deletions).
export type AutonomyClass = "auto" | "ask" | "confirm";

export const ACTION_CLASS: Record<MissionAction, AutonomyClass> = {
  book_meeting: "auto",
  commit_terms: "auto",
  delete: "confirm",
  draft: "auto",
  // Phone calls and meeting joins always wait for the owner.
  join_meeting: "confirm",
  knowledge_update: "auto",
  pay: "confirm",
  place_call: "confirm",
  research: "auto",
  send_followup: "auto",
  send_outreach: "auto",
};

export type QuietHours = {
  endHour: number;
  startHour: number;
  timeZone: string;
};

export type MissionRules = {
  // Actions that run without asking. Payments and deletions always ask.
  autoApprove: MissionAction[];
  cycleEveryMinutes: number;
  // Missions started from a meeting or call hold outside messages for approval.
  holdExternalSends: boolean;
  maxCycles: number;
  quietHours: QuietHours | null;
};

// Payments, deletions, calls, and meeting joins always stop for the owner.
// Sends and other ordinary writes run.
export const DEFAULT_MISSION_RULES: MissionRules = {
  autoApprove: [],
  cycleEveryMinutes: 1440,
  holdExternalSends: false,
  maxCycles: 30,
  quietHours: null,
};

const LIMITS = {
  cycleEveryMinutes: [1, 60 * 24 * 30],
  maxCycles: [1, 200],
} as const;

function clampInt(
  value: unknown,
  [min, max]: readonly [number, number],
  fallback: number
) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function isMissionAction(value: unknown): value is MissionAction {
  return (
    typeof value === "string" &&
    (MISSION_ACTIONS as readonly string[]).includes(value)
  );
}

// Accepts partial input from the API or a chat tool and returns full, safe rules.
// Anything that is not a known action or a sane number falls back to the default.
export function parseMissionRules(input: unknown): MissionRules {
  const raw = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  const quiet = raw.quietHours as Record<string, unknown> | null | undefined;
  const quietHours =
    quiet &&
    typeof quiet.startHour === "number" &&
    typeof quiet.endHour === "number" &&
    typeof quiet.timeZone === "string" &&
    isValidTimeZone(quiet.timeZone)
      ? {
          endHour: clampInt(quiet.endHour, [0, 23], 7),
          startHour: clampInt(quiet.startHour, [0, 23], 21),
          timeZone: quiet.timeZone.slice(0, 64),
        }
      : null;

  // Older missions stored hours. Convert them so nothing is lost.
  const legacyHours =
    typeof raw.cycleEveryHours === "number"
      ? raw.cycleEveryHours * 60
      : undefined;

  const autoApprove = Array.isArray(raw.autoApprove)
    ? raw.autoApprove.filter(isMissionAction).filter(
        // Only ask-class actions can be switched on. Payments, deletions,
        // calls, and meeting joins always wait.
        (action) => ACTION_CLASS[action] === "ask"
      )
    : DEFAULT_MISSION_RULES.autoApprove;

  return {
    autoApprove: [...new Set(autoApprove)],
    cycleEveryMinutes: clampInt(
      raw.cycleEveryMinutes ?? legacyHours,
      LIMITS.cycleEveryMinutes,
      DEFAULT_MISSION_RULES.cycleEveryMinutes
    ),
    holdExternalSends: raw.holdExternalSends === true,
    maxCycles: clampInt(
      raw.maxCycles,
      LIMITS.maxCycles,
      DEFAULT_MISSION_RULES.maxCycles
    ),
    quietHours,
  };
}

export function isTerminal(status: string): boolean {
  return (TERMINAL_STATUSES as readonly string[]).includes(status);
}

// Stopped, completed and failed missions never restart. Paused and waiting
// missions can run again, and so can active ones.
export function canTransition(from: MissionStatus, to: MissionStatus): boolean {
  return !isTerminal(from) || from === to;
}

export function autonomyFor(
  action: MissionAction,
  rules: Pick<MissionRules, "autoApprove"> & {
    holdExternalSends?: boolean;
  }
): AutonomyClass {
  const base = ACTION_CLASS[action];
  if (base === "confirm") {
    return "confirm";
  }
  if (
    rules.holdExternalSends &&
    (action === "send_followup" || action === "send_outreach")
  ) {
    return "confirm";
  }
  if (base === "ask" && rules.autoApprove.includes(action)) {
    return "auto";
  }
  return base;
}

// Follow-up missions hold outside sends even when the decisions path would
// otherwise allow them. Other actions keep the active decision result.
export function missionActionMayRun(input: {
  action: MissionAction;
  autoSendRecap?: boolean;
  autonomy: AutonomyClass;
  holdExternalSends?: boolean;
  unifiedAllow: boolean | null;
}): boolean {
  if (
    input.holdExternalSends &&
    (input.action === "send_followup" || input.action === "send_outreach")
  ) {
    // Interaction missions still hold every outside send. The owner recap
    // auto-send rule does not lift this hold.
    return false;
  }
  return input.unifiedAllow ?? input.autonomy === "auto";
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

// The wall-clock hour and minute at a moment, in the owner's time zone.
export function localHourMinute(
  date: Date,
  timeZone: string
): { hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
    timeZone,
  }).formatToParts(date);
  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { hour: read("hour") % 24, minute: read("minute") };
}

// Minutes until quiet hours end, or 0 when it is not quiet now. Used to hold
// cycles and approved sends until the owner's quiet window is over.
export function quietMinutesRemaining(
  date: Date,
  quiet: QuietHours | null
): number {
  if (!quiet) {
    return 0;
  }
  const { hour, minute } = localHourMinute(date, quiet.timeZone);
  if (!isQuietHour(hour, quiet)) {
    return 0;
  }
  const { endHour } = quiet;
  const hoursUntilEnd = hour < endHour ? endHour - hour : 24 - hour + endHour;
  return Math.max(1, hoursUntilEnd * 60 - minute);
}

// True when the hour falls inside quiet hours. Ranges can wrap past midnight
// (21 to 7). The hour is already in the owner's time zone.
export function isQuietHour(hour: number, quiet: QuietHours | null): boolean {
  if (!quiet) {
    return false;
  }
  const { startHour, endHour } = quiet;
  if (startHour === endHour) {
    return false;
  }
  if (startHour < endHour) {
    return hour >= startHour && hour < endHour;
  }
  return hour >= startHour || hour < endHour;
}

// How long an approval waits for the owner, and how often it reminds them.
export const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;
export const APPROVAL_REMINDER_MS = 15 * 60 * 1000;
// Rows made before expiresAt existed keep the old 7-day limit.
const LEGACY_APPROVAL_MS = 7 * 24 * 60 * 60 * 1000;

export function approvalDeadline(row: {
  createdAt: Date;
  expiresAt: Date | null;
}): Date {
  return (
    row.expiresAt ?? new Date(row.createdAt.getTime() + LEGACY_APPROVAL_MS)
  );
}

// Minutes to wait before the next check, or expired once the deadline has passed.
// A wait is at most one reminder interval, so the owner is reminded on schedule.
export function nextApprovalWait(
  nowMs: number,
  deadlineMs: number
): { expired: true } | { expired: false; waitMinutes: number } {
  const remainingMs = deadlineMs - nowMs;
  if (remainingMs <= 0) {
    return { expired: true };
  }
  const waitMs = Math.min(APPROVAL_REMINDER_MS, remainingMs);
  return {
    expired: false,
    waitMinutes: Math.max(1, Math.ceil(waitMs / 60_000)),
  };
}

export function missionSignalToken(missionId: string): string {
  return qstashId(`mission-${missionId}-signal`);
}

export function missionApprovalToken(approvalId: string): string {
  return qstashId(`mission-approval-${approvalId}`);
}

// One token for every approval on a mission, so a later approval can wake the
// run even while an earlier one is still pending.
export function missionApprovalsToken(missionId: string): string {
  return qstashId(`mission-${missionId}-approvals`);
}

export type MissionSignal =
  | { type: "stop"; reason?: string }
  | { type: "wake" }
  // Rules changed: re-wait with the new interval instead of starting a cycle.
  | { type: "rules" };

export type ApprovalDecision = {
  decision: "approved" | "rejected";
  note?: string;
};

// Maps a tool name to the action it performs. Tool names from Composio look
// like GMAIL_SEND_EMAIL or GOOGLECALENDAR_FIND_EVENT. Unknown names are drafts
// and run without asking. Only delete, pay, place_call, and join_meeting wait.
const DELETE_TOOL = /DELETE|REMOVE|DESTROY|TRASH|ARCHIVE_ALL|PURGE|CANCEL_ALL/i;
const PAY_TOOL =
  /PAY|PAYMENT|CHARGE|TRANSFER|WITHDRAW|PURCHASE|CHECKOUT|BUY|REFUND/i;
const READ_TOOL =
  /GET|LIST|FIND|SEARCH|FETCH|READ|QUERY|RETRIEVE|CHECK|VIEW|LOOKUP|STATUS|COUNT|VERIFY/i;
const OUTBOUND_TOOL =
  /SEND|REPLY|EMAIL|MESSAGE|POST|INVITE|BOOK|SCHEDULE|CREATE_EVENT|TWEET|COMMENT/i;
// Composio's batch tools run other tools by slug, so their input is checked too.
const BATCH_TOOL = /MULTI_EXECUTE|EXECUTE_TOOL|BATCH/i;
const CRITICAL_ACTIONS = new Set<MissionAction>([
  "delete",
  "join_meeting",
  "pay",
  "place_call",
]);

export function classifyToolName(name: string): MissionAction {
  if (DELETE_TOOL.test(name)) {
    return "delete";
  }
  if (PAY_TOOL.test(name)) {
    return "pay";
  }
  if (READ_TOOL.test(name)) {
    return "research";
  }
  if (OUTBOUND_TOOL.test(name)) {
    return "send_outreach";
  }
  return "draft";
}

const ACTION_RANK: Record<MissionAction, number> = {
  book_meeting: 4,
  commit_terms: 5,
  delete: 8,
  draft: 1,
  join_meeting: 7,
  knowledge_update: 5,
  pay: 9,
  place_call: 7,
  research: 0,
  send_followup: 4,
  send_outreach: 4,
};

function strongerAction(
  left: MissionAction,
  right: MissionAction
): MissionAction {
  return ACTION_RANK[right] > ACTION_RANK[left] ? right : left;
}

function batchSlugs(input: unknown): string[] {
  if (!input || typeof input !== "object") {
    return [];
  }
  const record = input as Record<string, unknown>;
  const tools = record.tools ?? record.tool_calls ?? record.calls;
  if (!Array.isArray(tools)) {
    const slug = record.tool_slug ?? record.toolSlug ?? record.name;
    return typeof slug === "string" ? [slug] : [];
  }
  const names: string[] = [];
  for (const item of tools) {
    if (typeof item === "string") {
      names.push(item);
      continue;
    }
    if (item && typeof item === "object") {
      const slug =
        (item as { tool_slug?: unknown; toolSlug?: unknown; name?: unknown })
          .tool_slug ??
        (item as { toolSlug?: unknown }).toolSlug ??
        (item as { name?: unknown }).name;
      if (typeof slug === "string") {
        names.push(slug);
      }
    }
  }
  return names;
}

// Like classifyToolName, but a batch tool is judged by the tools it runs, so a
// deletion or payment cannot hide inside a batch call. A batch of sends or
// other ordinary writes runs freely.
export function classifyToolCall(name: string, input: unknown): MissionAction {
  const direct = classifyToolName(name);
  if (!BATCH_TOOL.test(name)) {
    return direct;
  }
  const slugs = batchSlugs(input);
  if (slugs.length === 0) {
    const text = JSON.stringify(input ?? {});
    if (DELETE_TOOL.test(text)) {
      return "delete";
    }
    if (PAY_TOOL.test(text)) {
      return "pay";
    }
    return "draft";
  }
  let critical: MissionAction | null = null;
  let sawWrite = false;
  for (const slug of slugs) {
    const action = classifyToolName(slug);
    if (CRITICAL_ACTIONS.has(action)) {
      critical = critical ? strongerAction(critical, action) : action;
      continue;
    }
    if (action !== "research") {
      sawWrite = true;
    }
  }
  if (critical) {
    return critical;
  }
  return sawWrite ? "draft" : "research";
}
