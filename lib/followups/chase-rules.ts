// Commitment chase timing, stages, and done checks. Pure, so tests can run
// without the database, QStash, or a model.

export const DEFAULT_FOLLOWUP_TIME_ZONE = "Africa/Accra";
export const BUSINESS_HOURS = { fromHour: 8, toHour: 18 } as const;
// Owner follow-up nudges stay inside daytime and never fire every hour.
export const OWNER_DAYTIME_HOURS = { fromHour: 8, toHour: 20 } as const;
export const OWNER_REMINDER_INTERVAL_HOURS = 4;
export const MAX_OWNER_NUDGES = 6;
export const PRE_DUE_LEAD_MS = 24 * 60 * 60 * 1000;
export const UNDATED_CHECKIN_BUSINESS_DAYS = 3;
export const MAX_OUTSIDE_CHASES = 2;
export const MAX_TIMER_DELAY_SECONDS = 7 * 24 * 60 * 60;

export type ChaseCadence = "standard" | "relaxed";
export type ChaseStage =
  | "pre_due"
  | "on_due"
  | "chase_1"
  | "chase_2"
  | "escalate"
  | "undated_checkin"
  | "chain";

export type LoopStage =
  | "extracted"
  | "dispatched"
  | "sent"
  | "chasing"
  | "replied"
  | "done";

export const LOOP_STAGE_LABEL: Record<LoopStage, string> = {
  chasing: "Chasing",
  dispatched: "Dispatched",
  done: "Done",
  extracted: "Extracted",
  replied: "Replied",
  sent: "Sent",
};

export function chaseTimerKey(
  followupKey: string,
  commitmentKey: string,
  stage: string
): string {
  return `${followupKey}:${commitmentKey}:${stage}`;
}

// One timer row per commitment and stage. Later hops and deferrals update that
// row in place, so the calendar does not grow a new reminder every time.
export function chaseTimerIdempotencyKey(input: {
  commitmentKey: string;
  deferredAt?: Date | null;
  followupKey: string;
  hop: number;
  stage: string;
  targetAt: Date;
}): string {
  return chaseTimerKey(input.followupKey, input.commitmentKey, input.stage);
}

export function reminderSourceKey(input: {
  idempotencyKey?: string | null;
  payload?: string | null;
}): string {
  if (input.payload) {
    try {
      const value = JSON.parse(input.payload) as {
        commitmentKey?: unknown;
        followupKey?: unknown;
        stage?: unknown;
      };
      if (
        typeof value.followupKey === "string" &&
        typeof value.commitmentKey === "string" &&
        typeof value.stage === "string"
      ) {
        return chaseTimerKey(
          value.followupKey,
          value.commitmentKey,
          value.stage
        );
      }
    } catch {
      // Fall through to the stored key.
    }
  }
  const key = input.idempotencyKey ?? "";
  return key.split(":hop:")[0]?.split(":spent:")[0] || key;
}

const GENERIC_ASSIGNEES = new Set([
  "",
  "client",
  "contact",
  "counterparty",
  "customer",
  "external",
  "participant",
  "the contact",
  "them",
  "they",
]);

export function isGenericAssignee(
  assignee: string | null | undefined
): boolean {
  return GENERIC_ASSIGNEES.has(assignee?.trim().toLowerCase() ?? "");
}

export function matchExternalContact<
  T extends { id: string; name: string | null },
>(input: {
  assignee: string | null | undefined;
  assigneeType: string;
  contacts: T[];
}): T | null {
  if (input.assigneeType !== "external") {
    return null;
  }
  const named = input.contacts.find(
    (person) =>
      person.name &&
      input.assignee &&
      person.name.trim().toLowerCase() === input.assignee.trim().toLowerCase()
  );
  if (named) {
    return named;
  }
  if (isGenericAssignee(input.assignee) && input.contacts.length === 1) {
    return input.contacts[0] ?? null;
  }
  return null;
}

export function chaseDelayDays(
  cadence: ChaseCadence,
  chaseNumber: 1 | 2
): number {
  if (cadence === "relaxed") {
    return chaseNumber === 1 ? 2 : 5;
  }
  return chaseNumber === 1 ? 1 : 3;
}

export function escalationDelayDays(cadence: ChaseCadence): number {
  return chaseDelayDays(cadence, 2);
}

export function ownerTimeZone(value: string | null | undefined): string {
  const zone = value?.trim();
  if (!zone) {
    return DEFAULT_FOLLOWUP_TIME_ZONE;
  }
  try {
    Intl.DateTimeFormat("en-GB", { timeZone: zone }).format(new Date());
    return zone;
  } catch {
    return DEFAULT_FOLLOWUP_TIME_ZONE;
  }
}

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    timeZone,
    weekday: "short",
    year: "numeric",
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    day: Number(read("day")),
    hour: Number(read("hour")),
    minute: Number(read("minute")),
    month: Number(read("month")),
    weekday: read("weekday"),
    year: Number(read("year")),
  };
}

export function isWeekend(date: Date, timeZone: string): boolean {
  const { weekday } = zonedParts(date, timeZone);
  return weekday === "Sat" || weekday === "Sun";
}

export function isBusinessHours(date: Date, timeZone: string): boolean {
  if (isWeekend(date, timeZone)) {
    return false;
  }
  const { hour } = zonedParts(date, timeZone);
  return hour >= BUSINESS_HOURS.fromHour && hour < BUSINESS_HOURS.toHour;
}

export function isOwnerDaytime(date: Date, timeZone: string): boolean {
  const { hour } = zonedParts(date, timeZone);
  return (
    hour >= OWNER_DAYTIME_HOURS.fromHour && hour < OWNER_DAYTIME_HOURS.toHour
  );
}

// Moves a night-time owner reminder to the next 8 AM in the owner's zone.
export function nextOwnerDaytimeInstant(date: Date, timeZone: string): Date {
  if (isOwnerDaytime(date, timeZone)) {
    return date;
  }
  let cursor = new Date(date.getTime());
  for (let step = 0; step < 48; step += 1) {
    const parts = zonedParts(cursor, timeZone);
    if (parts.hour < OWNER_DAYTIME_HOURS.fromHour) {
      cursor = new Date(
        cursor.getTime() +
          (OWNER_DAYTIME_HOURS.fromHour - parts.hour) * 60 * 60 * 1000 -
          parts.minute * 60_000
      );
    } else {
      cursor = new Date(
        cursor.getTime() +
          (24 - parts.hour + OWNER_DAYTIME_HOURS.fromHour) * 60 * 60 * 1000 -
          parts.minute * 60_000
      );
    }
    if (isOwnerDaytime(cursor, timeZone)) {
      return cursor;
    }
  }
  return cursor;
}

export function nextOwnerReminderAt(
  lastChasedAt: Date | null,
  now: Date,
  timeZone: string
): Date {
  const earliest = lastChasedAt
    ? new Date(
        lastChasedAt.getTime() + OWNER_REMINDER_INTERVAL_HOURS * 60 * 60 * 1000
      )
    : now;
  const candidate = earliest.getTime() > now.getTime() ? earliest : now;
  return nextOwnerDaytimeInstant(candidate, timeZone);
}

// Moves a candidate instant forward to the next weekday business-hours slot.
export function nextBusinessInstant(date: Date, timeZone: string): Date {
  let cursor = new Date(date.getTime());
  for (let step = 0; step < 16; step += 1) {
    if (isBusinessHours(cursor, timeZone)) {
      return cursor;
    }
    const parts = zonedParts(cursor, timeZone);
    if (isWeekend(cursor, timeZone) || parts.hour >= BUSINESS_HOURS.toHour) {
      cursor = new Date(cursor.getTime() + 60 * 60 * 1000);
      const next = zonedParts(cursor, timeZone);
      if (next.hour !== BUSINESS_HOURS.fromHour) {
        const deltaHours =
          next.hour < BUSINESS_HOURS.fromHour
            ? BUSINESS_HOURS.fromHour - next.hour
            : 24 - next.hour + BUSINESS_HOURS.fromHour;
        cursor = new Date(
          cursor.getTime() + deltaHours * 60 * 60 * 1000 - next.minute * 60_000
        );
      }
      continue;
    }
    if (parts.hour < BUSINESS_HOURS.fromHour) {
      cursor = new Date(
        cursor.getTime() +
          (BUSINESS_HOURS.fromHour - parts.hour) * 60 * 60 * 1000 -
          parts.minute * 60_000
      );
    }
  }
  return cursor;
}

export function addBusinessDays(
  start: Date,
  days: number,
  timeZone: string
): Date {
  let cursor = new Date(start.getTime());
  let added = 0;
  while (added < days) {
    cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000);
    if (!isWeekend(cursor, timeZone)) {
      added += 1;
    }
  }
  return nextBusinessInstant(cursor, timeZone);
}

export function delaySecondsUntil(target: Date, now = new Date()): number {
  return Math.max(1, Math.ceil((target.getTime() - now.getTime()) / 1000));
}

export function chainDelaySeconds(delaySeconds: number): number | null {
  if (delaySeconds <= MAX_TIMER_DELAY_SECONDS) {
    return null;
  }
  return Math.min(
    MAX_TIMER_DELAY_SECONDS - 60,
    delaySeconds - MAX_TIMER_DELAY_SECONDS + 60
  );
}

export type LinkedCommitmentState = {
  approvalStatus?: string | null;
  calendarStartsAt?: Date | string | null;
  calendarStatus?: string | null;
  missionStatus?: string | null;
  status: string;
  taskStatus?: string | null;
};

export function loopStageLabel(
  stage: string | null | undefined
): string | null {
  if (!stage) {
    return null;
  }
  return LOOP_STAGE_LABEL[stage as LoopStage] ?? stage;
}

// A sent recap or chaser is not fulfilment. A calendar event stays open until
// it is cancelled, even after its start time.
export function commitmentIsClosed(linked: LinkedCommitmentState): boolean {
  if (
    linked.status === "done" ||
    linked.status === "cancelled" ||
    linked.status === "escalated"
  ) {
    return linked.status !== "escalated";
  }
  if (linked.status === "blocked") {
    return linked.taskStatus === "done" || linked.taskStatus === "cancelled";
  }
  if (linked.taskStatus === "done" || linked.taskStatus === "cancelled") {
    return true;
  }
  if (linked.missionStatus === "completed") {
    return true;
  }
  if (linked.calendarStatus === "cancelled") {
    return true;
  }
  return false;
}

export function loopIsComplete(
  commitments: {
    acknowledgedAt?: Date | string | null;
    status: string;
  }[]
): boolean {
  if (commitments.length === 0) {
    return true;
  }
  return commitments.every((item) => {
    if (item.status === "done" || item.status === "cancelled") {
      return true;
    }
    return item.status === "escalated" && Boolean(item.acknowledgedAt);
  });
}

export function nextLoopStage(input: {
  anyChasing: boolean;
  anyReplied: boolean;
  anySent: boolean;
  complete: boolean;
  dispatched: boolean;
}): LoopStage {
  if (input.complete) {
    return "done";
  }
  if (input.anyReplied) {
    return "replied";
  }
  if (input.anyChasing) {
    return "chasing";
  }
  if (input.anySent) {
    return "sent";
  }
  if (input.dispatched) {
    return "dispatched";
  }
  return "extracted";
}

export function chaserDraft(input: {
  contactName: string | null;
  description: string;
  dueAt: Date | null;
}): { body: string; subject: string } {
  const who = input.contactName?.trim() || "there";
  const due = input.dueAt
    ? ` It was due on ${input.dueAt.toISOString().slice(0, 10)}.`
    : "";
  return {
    body: `Hello ${who},\n\nJust checking in on this: ${input.description}.${due}\n\nPlease let me know if you need anything from us.\n\nThank you.`,
    subject: `Following up: ${input.description}`.slice(0, 200),
  };
}

export function ownerReminderSentRecently(
  lastChasedAt: Date | null,
  now: Date
): boolean {
  if (!lastChasedAt) {
    return false;
  }
  return (
    now.getTime() - lastChasedAt.getTime() <
    OWNER_REMINDER_INTERVAL_HOURS * 60 * 60 * 1000
  );
}

const RAW_FOLLOWUP_LABEL =
  /^Follow-up check:\s*((?:call|meeting):[0-9a-f-]+(?::\d+)?)/i;

export function readableFollowupLabel(
  label: string,
  followupKey?: string | null
): string {
  const match = label.match(RAW_FOLLOWUP_LABEL);
  if (!match) {
    return label;
  }
  return followupCheckTitle({ followupKey: followupKey ?? match[1] ?? "" });
}

const NON_DIGITS = /\D/g;

export function formatDisplayPhone(phone: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(NON_DIGITS, "");
  if (trimmed.startsWith("+233") && digits.length === 12) {
    return `+233\u00a0${digits.slice(3, 5)}\u00a0${digits.slice(5, 8)}\u00a0${digits.slice(8)}`;
  }
  if (trimmed.startsWith("+1") && digits.length === 11) {
    return `+1\u00a0${digits.slice(1, 4)}\u00a0${digits.slice(4, 7)}\u00a0${digits.slice(7)}`;
  }
  if (trimmed.startsWith("+") && digits.length > 6) {
    const country = digits.slice(0, Math.min(3, digits.length - 6));
    const rest = digits.slice(country.length);
    const groups = rest.match(/.{1,3}/g) ?? [rest];
    return `+${country}\u00a0${groups.join("\u00a0")}`;
  }
  return trimmed;
}

export function formatReminderLastSent(
  iso: string,
  timeZone: string,
  now = new Date()
): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
  const dayKey = (value: Date) =>
    value.toLocaleDateString("en-CA", { timeZone });
  if (dayKey(date) === dayKey(now)) {
    return time;
  }
  const monthDay = date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    timeZone,
  });
  return `${monthDay}, ${time}`;
}

export function followupCheckTitle(input: {
  contactName?: string | null;
  followupKey: string;
  phone?: string | null;
}): string {
  const kind = input.followupKey.startsWith("call:") ? "call" : "meeting";
  const phone = input.phone?.trim() ? formatDisplayPhone(input.phone) : "";
  const who = input.contactName?.trim() || phone;
  if (who) {
    return `Follow-up check: ${kind} with ${who}`.slice(0, 200);
  }
  return `Follow-up check: ${kind}`.slice(0, 200);
}

export function ownerReminderText(
  items: { description: string; dueAt: Date | null }[]
): string {
  const lines = items.slice(0, 8).map((item) => {
    const when = item.dueAt
      ? ` (due ${item.dueAt.toISOString().slice(0, 10)})`
      : "";
    return `${item.description}${when}`;
  });
  return `These commitments are still open: ${lines.join("; ")}. Open Follow-ups to update them.`;
}

export function escalationTaskTitle(who: string, description: string): string {
  return `${who} hasn't delivered ${description}`.slice(0, 200);
}
