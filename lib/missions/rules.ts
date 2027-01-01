import { cachedToolHints } from "@/lib/composio/tool-hints";
import { qstashId } from "@/lib/qstash/ids";

function cachedHintsForClassify(name: string) {
  return cachedToolHints(name);
}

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

// When decisions are off, payments, deletions, calls, and meeting joins stop
// for the owner. Sends and other ordinary writes run on that legacy path.
// When decisions are on, outbound sends also follow the owner's approval mode.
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

// Interaction-mission sends follow hard limits and the owner's approval mode.
// Other actions keep the active decision result.
export function missionActionMayRun(input: {
  action: MissionAction;
  autonomy: AutonomyClass;
  holdExternalSends?: boolean;
  unifiedAllow: boolean | null;
}): boolean {
  if (
    input.holdExternalSends &&
    (input.action === "send_followup" || input.action === "send_outreach") &&
    input.unifiedAllow === null
  ) {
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
// like GMAIL_SEND_EMAIL or GOOGLECALENDAR_FIND_EVENT. Matching is by whole
// tokens, so THREAD is not READ, BUYER is not BUY, and PAYLOAD is not PAY.
// Unknown names are drafts and run without asking. Only delete, pay,
// place_call, and join_meeting wait.
const DELETE_TOKENS = new Set([
  "CANCEL_ALL",
  "DELETE",
  "DESTROY",
  "PURGE",
  "REMOVE",
  "TRASH",
]);
const PAY_TOKENS = new Set([
  "BUY",
  "CHARGE",
  "CHECKOUT",
  "PAY",
  "PAYMENT",
  "PAYMENTS",
  "PURCHASE",
  "REFUND",
  "TRANSFER",
  "WITHDRAW",
]);
const READ_TOKENS = new Set([
  "CHECK",
  "COUNT",
  "FETCH",
  "FIND",
  "GET",
  "LIST",
  "LOOKUP",
  "QUERY",
  "READ",
  "RETRIEVE",
  "SEARCH",
  "STATUS",
  "VERIFY",
  "VIEW",
]);
const OUTBOUND_TOKENS = new Set([
  "BOOK",
  "COMMENT",
  "INVITE",
  "POST",
  "REPLY",
  "SCHEDULE",
  "SEND",
  "TWEET",
]);
// Composio's batch tools run other tools by slug, so their input is checked too.
const BATCH_TOOL = /MULTI_EXECUTE|EXECUTE_TOOL|BATCH/i;
const TOOL_SLUG = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/;

export function toolNameTokens(name: string): string[] {
  return name
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
}

function hasToken(tokens: string[], allowed: Set<string>): boolean {
  if (tokens.some((token) => allowed.has(token))) {
    return true;
  }
  for (let index = 0; index < tokens.length - 1; index += 1) {
    if (allowed.has(`${tokens[index]}_${tokens[index + 1]}`)) {
      return true;
    }
  }
  return false;
}

function hasCreateEvent(tokens: string[]): boolean {
  for (let index = 0; index < tokens.length - 1; index += 1) {
    if (tokens[index] === "CREATE" && tokens[index + 1] === "EVENT") {
      return true;
    }
  }
  return false;
}

export function classifyToolName(name: string): MissionAction {
  const hints = cachedHintsForClassify(name);
  if (hints) {
    if (hints.destructiveHint) {
      return "delete";
    }
    if (
      hints.readOnlyHint ||
      hints.httpMethod === "GET" ||
      hints.httpMethod === "HEAD"
    ) {
      return "research";
    }
  }
  const tokens = toolNameTokens(name);
  const upper = name.toUpperCase();
  if (
    hasToken(tokens, DELETE_TOKENS) ||
    upper.includes("ARCHIVE_ALL") ||
    upper.includes("CANCEL_ALL")
  ) {
    return "delete";
  }
  if (hasToken(tokens, PAY_TOKENS)) {
    return "pay";
  }
  // A draft is not a send. EMAIL and MESSAGE are nouns, so a read or a label
  // change is not outreach unless the slug also sends, replies, or forwards.
  if (tokens.includes("DRAFT") && !hasToken(tokens, OUTBOUND_TOKENS)) {
    return "draft";
  }
  // Forwarding mail is a send. Browser "forward" is not.
  if (
    tokens.includes("FORWARD") &&
    (tokens.includes("EMAIL") ||
      tokens.includes("MAIL") ||
      tokens.includes("MESSAGE"))
  ) {
    return "send_outreach";
  }
  // A reply or send is outreach even when the slug also contains a read-like
  // token such as THREAD.
  if (hasToken(tokens, OUTBOUND_TOKENS) || hasCreateEvent(tokens)) {
    return "send_outreach";
  }
  if (hasToken(tokens, READ_TOKENS)) {
    return "research";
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

function collectSlug(value: unknown, into: string[]) {
  if (typeof value === "string" && TOOL_SLUG.test(value.trim())) {
    into.push(value.trim());
  }
}

function batchSlugs(input: unknown): string[] {
  if (!input || typeof input !== "object") {
    return [];
  }
  const names: string[] = [];
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") {
      collectSlug(value, names);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }
    const record = value as Record<string, unknown>;
    collectSlug(record.tool_slug, names);
    collectSlug(record.toolSlug, names);
    collectSlug(record.slug, names);
    for (const nested of Object.values(record)) {
      if (nested && typeof nested === "object") {
        visit(nested);
      }
    }
  };
  visit(input);
  if (names.length > 0) {
    return [...new Set(names)];
  }
  const record = input as Record<string, unknown>;
  collectSlug(record.tool_slug ?? record.toolSlug ?? record.name, names);
  return names;
}

// Like classifyToolName, but a batch tool is judged by the tools it runs, so a
// deletion or payment cannot hide inside a batch call. Message bodies are never
// scanned: a reply that mentions paying an invoice is still a reply.
export function classifyToolCall(name: string, input: unknown): MissionAction {
  const direct = classifyToolName(name);
  if (!BATCH_TOOL.test(name)) {
    return direct;
  }
  const slugs = batchSlugs(input);
  if (slugs.length === 0) {
    return "draft";
  }
  let strongest: MissionAction = "research";
  for (const slug of slugs) {
    strongest = strongerAction(strongest, classifyToolName(slug));
  }
  return strongest;
}
