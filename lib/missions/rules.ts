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
  "pay",
  "delete",
] as const;
export type MissionAction = (typeof MISSION_ACTIONS)[number];

// auto: Kolu does it and logs it. ask: runs unless the owner turns asking on.
// confirm: always waits for the owner, even if the owner allowed everything else
// (payments and deletions).
export type AutonomyClass = "auto" | "ask" | "confirm";

export const ACTION_CLASS: Record<MissionAction, AutonomyClass> = {
  book_meeting: "ask",
  commit_terms: "ask",
  delete: "confirm",
  draft: "auto",
  pay: "confirm",
  research: "auto",
  send_followup: "ask",
  send_outreach: "ask",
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
  maxContacts: number;
  maxCycles: number;
  maxSendsPerDay: number;
  quietHours: QuietHours | null;
};

// Missions run on their own. Only payments and deletions stop for the owner.
// The owner can turn asking on for everything else.
export const DEFAULT_MISSION_RULES: MissionRules = {
  autoApprove: [
    "send_outreach",
    "send_followup",
    "book_meeting",
    "commit_terms",
  ],
  cycleEveryMinutes: 1440,
  maxContacts: 50,
  maxCycles: 30,
  maxSendsPerDay: 20,
  quietHours: null,
};

const LIMITS = {
  cycleEveryMinutes: [1, 60 * 24 * 30],
  maxContacts: [0, 1000],
  maxCycles: [1, 200],
  maxSendsPerDay: [0, 500],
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
        // Payments and deletions always ask, so they cannot be switched on.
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
    maxContacts: clampInt(
      raw.maxContacts,
      LIMITS.maxContacts,
      DEFAULT_MISSION_RULES.maxContacts
    ),
    maxCycles: clampInt(
      raw.maxCycles,
      LIMITS.maxCycles,
      DEFAULT_MISSION_RULES.maxCycles
    ),
    maxSendsPerDay: clampInt(
      raw.maxSendsPerDay,
      LIMITS.maxSendsPerDay,
      DEFAULT_MISSION_RULES.maxSendsPerDay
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
  rules: Pick<MissionRules, "autoApprove">
): AutonomyClass {
  const base = ACTION_CLASS[action];
  if (base === "confirm") {
    return "confirm";
  }
  if (base === "ask" && rules.autoApprove.includes(action)) {
    return "auto";
  }
  return base;
}

export type QuotaInput = {
  contactsSoFar: number;
  sendsToday: number;
};

export type QuotaResult =
  | { allowed: true }
  | { allowed: false; reason: string };

// Checked before any outbound action. Sending more than the daily cap or
// contacting more people than the mission allows is refused, not queued.
export function checkQuota(
  action: MissionAction,
  usage: QuotaInput,
  rules: Pick<MissionRules, "maxContacts" | "maxSendsPerDay">
): QuotaResult {
  const outbound = action === "send_outreach" || action === "send_followup";
  if (!outbound) {
    return { allowed: true };
  }
  if (usage.sendsToday >= rules.maxSendsPerDay) {
    return {
      allowed: false,
      reason: `Daily send limit reached (${rules.maxSendsPerDay}).`,
    };
  }
  if (action === "send_outreach" && usage.contactsSoFar >= rules.maxContacts) {
    return {
      allowed: false,
      reason: `Contact limit reached (${rules.maxContacts}).`,
    };
  }
  return { allowed: true };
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

export function missionSignalToken(missionId: string): string {
  return `mission:${missionId}:signal`;
}

export function missionApprovalToken(approvalId: string): string {
  return `mission-approval:${approvalId}`;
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
// like GMAIL_SEND_EMAIL or GOOGLECALENDAR_FIND_EVENT. Anything that does not
// match is treated as a commitment, which runs unless the owner turns asking on.
const DELETE_TOOL = /DELETE|REMOVE|DESTROY|TRASH|ARCHIVE_ALL|PURGE|CANCEL_ALL/i;
const PAY_TOOL =
  /PAY|PAYMENT|CHARGE|TRANSFER|WITHDRAW|PURCHASE|CHECKOUT|BUY|REFUND|INVOICE_SEND/i;
const READ_TOOL =
  /GET|LIST|FIND|SEARCH|FETCH|READ|QUERY|RETRIEVE|CHECK|VIEW|LOOKUP/i;
const OUTBOUND_TOOL =
  /SEND|REPLY|EMAIL|MESSAGE|POST|INVITE|BOOK|SCHEDULE|CREATE_EVENT|TWEET|COMMENT/i;
// Composio's batch tools run other tools by slug, so their input is checked too.
const BATCH_TOOL = /MULTI_EXECUTE|EXECUTE_TOOL|BATCH/i;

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
  return "commit_terms";
}

// Like classifyToolName, but a batch tool is judged by the tools it runs, so a
// deletion or payment cannot hide inside a batch call.
export function classifyToolCall(name: string, input: unknown): MissionAction {
  const direct = classifyToolName(name);
  if (!BATCH_TOOL.test(name)) {
    return direct;
  }
  const slugs = JSON.stringify(input ?? {});
  if (DELETE_TOOL.test(slugs)) {
    return "delete";
  }
  if (PAY_TOOL.test(slugs)) {
    return "pay";
  }
  return direct;
}
