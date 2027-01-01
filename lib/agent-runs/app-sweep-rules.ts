// Pure helpers for connected-app check-in sweeps. No Composio calls and no
// database, so detection, ranking, and prompt lines can be tested from fixtures.

import { toolkitSlugKey } from "@/lib/apps-slug";
import type { AttentionItem } from "@/lib/dashboard/attention";
import type { DashboardTone } from "@/lib/dashboard/types";

export const SWEEP_CALL_TIMEOUT_MS = 8000;
export const SWEEP_BUDGET_MS = 40_000;
export const SWEEP_FINDING_CAP = 8;
export const CHECK_IN_ITEM_CAP = 12;
export const CHECK_IN_DETAIL_CAP = 160;
export const EMAIL_UNANSWERED_MS = 24 * 3_600_000;
export const EMAIL_URGENT_MS = 48 * 3_600_000;
export const CALENDAR_LOOKAHEAD_MS = 4 * 3_600_000;
export const TASK_STALE_MS = 7 * 24 * 3_600_000;
export const GITHUB_STALE_MS = 24 * 3_600_000;
export const DEAL_QUIET_MS = 14 * 24 * 3_600_000;
export const SUGGESTION_RESURFACE_MS = 4 * 24 * 3_600_000;
export const GITHUB_REPO_CAP = 8;
export const GITHUB_PR_CAP = 12;

export type ProposedAction = {
  action: string;
  payload?: Record<string, unknown>;
  summary: string;
  toolName?: string;
};

export type SweepFinding = {
  detail: string;
  href?: string;
  label: string;
  proposedAction?: ProposedAction;
  subject: string;
  urgency: number;
};

export type RankedCheckInItem = {
  detail: string;
  href?: string;
  label: string;
  proposedAction?: ProposedAction;
  subject: string;
  urgency: number;
};

const NEWSLETTER_LABELS = new Set([
  "CATEGORY_FORUMS",
  "CATEGORY_PROMOTIONS",
  "CATEGORY_SOCIAL",
  "CATEGORY_UPDATES",
  "SPAM",
  "TRASH",
]);

const AUTOMATED_SENDER =
  /(?:^|[^\w])(?:no[-_.]?reply|do[-_.]?not[-_.]?reply|notifications?|newsletter|mailer-daemon|bounce|promo(?:tions)?|updates?|news@|info@|support@|billing@)/i;

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function asString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

export function unwrapAppData(result: unknown): unknown {
  const row = asRecord(result);
  if (!row) {
    return result;
  }
  if (typeof row.error === "string" && row.error.trim()) {
    return null;
  }
  if ("data" in row) {
    return row.data;
  }
  return result;
}

export function listFromResult(result: unknown): Record<string, unknown>[] {
  const data = unwrapAppData(result);
  if (Array.isArray(data)) {
    return data.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object"
    );
  }
  const row = asRecord(data) ?? asRecord(result);
  if (!row) {
    return [];
  }
  const nested =
    row.messages ??
    row.threads ??
    row.emails ??
    row.items ??
    row.value ??
    row.results ??
    row.issues ??
    row.cards ??
    row.tasks ??
    row.invoices ??
    row.deals ??
    row.repositories ??
    row.pull_requests ??
    row.Invoice ??
    row.Invoices;
  if (!Array.isArray(nested)) {
    const query = asRecord(row.QueryResponse);
    if (query && Array.isArray(query.Invoice)) {
      return query.Invoice.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object"
      );
    }
    return [];
  }
  return nested.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object"
  );
}

export function parseTime(value: unknown): Date | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const millis = value < 1_000_000_000_000 ? value * 1000 : value;
    const date = new Date(millis);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  if (/^\d+$/.test(value.trim())) {
    return parseTime(Number(value.trim()));
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function firstTime(
  row: Record<string, unknown>,
  keys: string[]
): Date | null {
  for (const key of keys) {
    const parsed = parseTime(row[key]);
    if (parsed) {
      return parsed;
    }
  }
  return null;
}

export function emailAddress(value: unknown): string | null {
  if (typeof value === "string") {
    const angled = value.match(/<([^>]+)>/);
    const raw = (angled?.[1] ?? value).trim().toLowerCase();
    return raw.includes("@") ? raw : raw || null;
  }
  const row = asRecord(value);
  if (!row) {
    return null;
  }
  return (
    emailAddress(row.email) ??
    emailAddress(row.address) ??
    emailAddress(asRecord(row.emailAddress)?.address) ??
    emailAddress(row.from)
  );
}

export function clip(text: string, cap = CHECK_IN_DETAIL_CAP): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (trimmed.length <= cap) {
    return trimmed;
  }
  return `${trimmed.slice(0, cap - 1).trimEnd()}…`;
}

export function ageLabel(from: Date, now: Date): string {
  const hours = Math.max(
    0,
    Math.round((now.getTime() - from.getTime()) / 3_600_000)
  );
  if (hours < 24) {
    return `${hours}h`;
  }
  const days = Math.round(hours / 24);
  return `${days}d`;
}

export function toolkitConnected(
  connected: Iterable<string>,
  slug: string
): boolean {
  const want = toolkitSlugKey(slug);
  for (const item of connected) {
    if (toolkitSlugKey(item) === want) {
      return true;
    }
  }
  return false;
}

export function schemaProperties(tool: unknown): {
  properties: Set<string>;
  required: Set<string>;
} | null {
  const row = asRecord(tool);
  if (!row) {
    return null;
  }
  const input =
    asRecord(row.inputParameters) ??
    asRecord(row.input_parameters) ??
    asRecord(row.parameters) ??
    row;
  const properties = asRecord(input.properties) ?? asRecord(input);
  if (!properties) {
    return null;
  }
  const names = Object.keys(properties).filter(
    (key) => key !== "type" && key !== "required" && key !== "properties"
  );
  if (names.length === 0) {
    return null;
  }
  const required = new Set(
    Array.isArray(input.required)
      ? input.required.filter(
          (item): item is string => typeof item === "string"
        )
      : []
  );
  return { properties: new Set(names), required };
}

// Keep only argument names the live schema accepts. If the schema is missing,
// keep the documented names so a lookup failure does not invent fields.
export function argsForSchema(
  desired: Record<string, unknown>,
  schema: { properties: Set<string>; required: Set<string> } | null,
  aliases: Record<string, string[]> = {}
): Record<string, unknown> | null {
  if (!schema) {
    return desired;
  }
  const mapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(desired)) {
    if (value === undefined) {
      continue;
    }
    if (schema.properties.has(key)) {
      mapped[key] = value;
      continue;
    }
    const alias = (aliases[key] ?? []).find((name) =>
      schema.properties.has(name)
    );
    if (alias) {
      mapped[alias] = value;
    }
  }
  for (const required of schema.required) {
    if (!(required in mapped)) {
      return null;
    }
  }
  return mapped;
}

function labelIds(message: Record<string, unknown>): string[] {
  const raw = message.labelIds ?? message.label_ids ?? message.labels;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((item): item is string => typeof item === "string");
}

export function isAutomatedMail(input: {
  categories?: unknown;
  from: string | null;
  headers?: unknown;
  labels?: string[];
  subject?: string | null;
}): boolean {
  const labels = input.labels ?? [];
  if (labels.some((label) => NEWSLETTER_LABELS.has(label.toUpperCase()))) {
    return true;
  }
  const categories = Array.isArray(input.categories)
    ? input.categories.filter(
        (item): item is string => typeof item === "string"
      )
    : [];
  if (
    categories.some((item) =>
      /promotions|social|updates|forums|newsletter/i.test(item)
    )
  ) {
    return true;
  }
  if (input.from && AUTOMATED_SENDER.test(input.from)) {
    return true;
  }
  if (
    input.subject &&
    /unsubscribe|newsletter|% off|webinar/i.test(input.subject)
  ) {
    return true;
  }
  const { headers } = input;
  if (Array.isArray(headers)) {
    for (const header of headers) {
      const row = asRecord(header);
      const name = asString(row?.name)?.toLowerCase();
      if (name === "list-unsubscribe" || name === "list-id") {
        return true;
      }
    }
  }
  return false;
}

function messageFrom(message: Record<string, unknown>): string | null {
  return (
    emailAddress(message.sender) ??
    emailAddress(message.from) ??
    emailAddress(message.from_email) ??
    emailAddress(asRecord(message.from)?.emailAddress)
  );
}

function messageSubject(message: Record<string, unknown>): string {
  return (
    asString(message.subject) ??
    asString(message.Subject) ??
    asString(asRecord(message.payload)?.subject) ??
    "(no subject)"
  );
}

function threadIdOf(row: Record<string, unknown>): string | null {
  return (
    asString(row.threadId) ??
    asString(row.thread_id) ??
    asString(row.conversationId) ??
    asString(row.id)
  );
}

function messagesOfThread(
  thread: Record<string, unknown>
): Record<string, unknown>[] {
  const nested = thread.messages ?? thread.emails;
  if (Array.isArray(nested)) {
    return nested.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object"
    );
  }
  return [thread];
}

function latestMessage(
  messages: Record<string, unknown>[]
): Record<string, unknown> | null {
  let latest: Record<string, unknown> | null = null;
  let latestAt = 0;
  for (const message of messages) {
    const at =
      firstTime(message, [
        "messageTimestamp",
        "internalDate",
        "receivedDateTime",
        "sentDateTime",
        "time",
        "date",
      ])?.getTime() ?? 0;
    if (!latest || at >= latestAt) {
      latest = message;
      latestAt = at;
    }
  }
  return latest;
}

export function unansweredMailFindings(input: {
  now: Date;
  ownerEmail: string | null;
  result: unknown;
  toolkit: "gmail" | "outlook";
}): SweepFinding[] {
  const owner = input.ownerEmail?.toLowerCase() ?? null;
  const threads = listFromResult(input.result);
  const findings: SweepFinding[] = [];
  for (const thread of threads) {
    const messages = messagesOfThread(thread);
    const last = latestMessage(messages);
    if (!last) {
      continue;
    }
    const from = messageFrom(last);
    if (owner && from && from === owner) {
      continue;
    }
    const labels = [...labelIds(thread), ...labelIds(last)];
    const subject = messageSubject(last);
    if (
      isAutomatedMail({
        categories: last.categories ?? thread.categories,
        from,
        headers:
          last.headers ??
          last.internetMessageHeaders ??
          asRecord(last.payload)?.headers,
        labels,
        subject,
      })
    ) {
      continue;
    }
    const at =
      firstTime(last, [
        "messageTimestamp",
        "internalDate",
        "receivedDateTime",
        "sentDateTime",
        "time",
        "date",
      ]) ?? input.now;
    const age = input.now.getTime() - at.getTime();
    const today =
      at.toISOString().slice(0, 10) === input.now.toISOString().slice(0, 10);
    if (age < EMAIL_UNANSWERED_MS && !today) {
      continue;
    }
    const id = threadIdOf(thread) ?? threadIdOf(last);
    if (!id) {
      continue;
    }
    const urgent = age >= EMAIL_URGENT_MS;
    const href =
      asString(last.webLink) ??
      asString(thread.webLink) ??
      (input.toolkit === "gmail"
        ? `https://mail.google.com/mail/u/0/#inbox/${id}`
        : undefined);
    findings.push({
      detail: clip(
        `${from ?? "Someone"} · ${subject} · waiting ${ageLabel(at, input.now)}`
      ),
      href,
      label: urgent ? "Unanswered email (over 2 days)" : "Unanswered email",
      proposedAction: {
        action: "send_followup",
        payload: { threadId: id, toolkit: input.toolkit },
        summary: `Draft a reply to ${from ?? "the sender"} about ${subject}`,
        toolName:
          input.toolkit === "gmail"
            ? "GMAIL_REPLY_TO_THREAD"
            : "OUTLOOK_REPLY_EMAIL",
      },
      subject: `app:${input.toolkit}:thread:${id}:unanswered`,
      urgency: urgent ? 92 : age >= EMAIL_UNANSWERED_MS ? 74 : 58,
    });
    if (findings.length >= SWEEP_FINDING_CAP) {
      break;
    }
  }
  return findings;
}

function eventStart(event: Record<string, unknown>): Date | null {
  const start = event.start ?? event.start_datetime ?? event.startDateTime;
  if (typeof start === "string") {
    return parseTime(start);
  }
  const row = asRecord(start);
  return parseTime(row?.dateTime) ?? parseTime(row?.date) ?? parseTime(start);
}

function eventEnd(event: Record<string, unknown>): Date | null {
  const end = event.end ?? event.end_datetime ?? event.endDateTime;
  if (typeof end === "string") {
    return parseTime(end);
  }
  const row = asRecord(end);
  return parseTime(row?.dateTime) ?? parseTime(row?.date) ?? parseTime(end);
}

function eventTitle(event: Record<string, unknown>): string {
  return (
    asString(event.summary) ??
    asString(event.subject) ??
    asString(event.title) ??
    "Untitled event"
  );
}

function eventAgenda(event: Record<string, unknown>): string {
  return (
    asString(event.description) ??
    asString(event.bodyPreview) ??
    asString(asRecord(event.body)?.content) ??
    ""
  );
}

export function calendarFindings(input: {
  now: Date;
  result: unknown;
  toolkit: "googlecalendar" | "outlook";
}): SweepFinding[] {
  const events = listFromResult(input.result)
    .map((event) => ({
      end: eventEnd(event),
      event,
      start: eventStart(event),
    }))
    .filter(
      (
        row
      ): row is { end: Date; event: Record<string, unknown>; start: Date } =>
        Boolean(row.start && row.end)
    )
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const findings: SweepFinding[] = [];
  const horizon = input.now.getTime() + CALENDAR_LOOKAHEAD_MS;
  for (const row of events) {
    if (
      row.start.getTime() > horizon ||
      row.end.getTime() < input.now.getTime()
    ) {
      continue;
    }
    const id =
      asString(row.event.id) ??
      asString(row.event.iCalUID) ??
      eventTitle(row.event);
    if (!eventAgenda(row.event)) {
      findings.push({
        detail: clip(
          `${eventTitle(row.event)} starts ${row.start.toISOString().slice(11, 16)} UTC and has no agenda`
        ),
        href:
          asString(row.event.htmlLink) ??
          asString(row.event.webLink) ??
          undefined,
        label: "Meeting has no agenda",
        proposedAction: {
          action: "draft",
          summary: `Draft an agenda for ${eventTitle(row.event)}`,
        },
        subject: `app:${input.toolkit}:event:${id}:no-agenda`,
        urgency: 52,
      });
    }
  }
  for (let i = 0; i < events.length; i += 1) {
    const current = events[i];
    if (!current) {
      continue;
    }
    for (let j = i + 1; j < events.length; j += 1) {
      const next = events[j];
      if (!next) {
        continue;
      }
      if (next.start.getTime() >= current.end.getTime()) {
        break;
      }
      const left = asString(current.event.id) ?? eventTitle(current.event);
      const right = asString(next.event.id) ?? eventTitle(next.event);
      findings.push({
        detail: clip(
          `${eventTitle(current.event)} overlaps ${eventTitle(next.event)}`
        ),
        label: "Calendar conflict",
        proposedAction: {
          action: "book_meeting",
          summary: `Propose a new time for ${eventTitle(next.event)}`,
        },
        subject: `app:${input.toolkit}:conflict:${left}:${right}`,
        urgency: 80,
      });
    }
  }
  return findings.slice(0, SWEEP_FINDING_CAP);
}

function taskTitle(row: Record<string, unknown>): string {
  return (
    asString(row.name) ??
    asString(row.title) ??
    asString(row.summary) ??
    asString(asRecord(row.fields)?.summary) ??
    "Untitled item"
  );
}

function taskId(row: Record<string, unknown>): string | null {
  return (
    asString(row.id) ??
    asString(row.gid) ??
    asString(row.key) ??
    asString(row.identifier)
  );
}

function taskDue(row: Record<string, unknown>): Date | null {
  const fields = asRecord(row.fields);
  return (
    firstTime(row, ["due", "dueDate", "due_on", "due_date", "dueAt"]) ??
    parseTime(fields?.duedate) ??
    parseTime(row.due_date)
  );
}

function taskUpdated(row: Record<string, unknown>): Date | null {
  const fields = asRecord(row.fields);
  return (
    firstTime(row, [
      "dateLastActivity",
      "modified_at",
      "updatedAt",
      "updated_at",
      "updated",
    ]) ?? parseTime(fields?.updated)
  );
}

function taskClosed(row: Record<string, unknown>): boolean {
  if (row.closed === true || row.completed === true) {
    return true;
  }
  const state =
    asString(row.state) ??
    asString(asRecord(row.state)?.name) ??
    asString(asRecord(row.status)?.status) ??
    asString(row.status) ??
    asString(asRecord(asRecord(row.fields)?.status)?.name);
  return Boolean(
    state && /done|complete|closed|canceled|cancelled/i.test(state)
  );
}

function taskHref(row: Record<string, unknown>): string | undefined {
  return (
    asString(row.url) ??
    asString(row.shortUrl) ??
    asString(row.permalink_url) ??
    asString(row.html_url) ??
    undefined
  );
}

export function taskFindings(input: {
  now: Date;
  result: unknown;
  toolkit: string;
}): SweepFinding[] {
  const findings: SweepFinding[] = [];
  const today = input.now.toISOString().slice(0, 10);
  for (const row of listFromResult(input.result)) {
    if (taskClosed(row)) {
      continue;
    }
    const id = taskId(row);
    if (!id) {
      continue;
    }
    const due = taskDue(row);
    const updated = taskUpdated(row);
    const title = taskTitle(row);
    if (
      due &&
      due.getTime() < input.now.getTime() &&
      due.toISOString().slice(0, 10) !== today
    ) {
      findings.push({
        detail: clip(`${title} · due ${due.toISOString().slice(0, 10)}`),
        href: taskHref(row),
        label: "Overdue app task",
        proposedAction: {
          action: "draft",
          summary: `Move or update ${title}`,
        },
        subject: `app:${input.toolkit}:task:${id}:overdue`,
        urgency: 86,
      });
    } else if (due && due.toISOString().slice(0, 10) === today) {
      findings.push({
        detail: clip(`${title} · due today`),
        href: taskHref(row),
        label: "App task due today",
        proposedAction: {
          action: "draft",
          summary: `Finish or reschedule ${title}`,
        },
        subject: `app:${input.toolkit}:task:${id}:due-today`,
        urgency: 70,
      });
    } else if (
      updated &&
      input.now.getTime() - updated.getTime() >= TASK_STALE_MS
    ) {
      findings.push({
        detail: clip(`${title} · no update in ${ageLabel(updated, input.now)}`),
        href: taskHref(row),
        label: "Stale app task",
        subject: `app:${input.toolkit}:task:${id}:stale`,
        urgency: 44,
      });
    }
    if (findings.length >= SWEEP_FINDING_CAP) {
      break;
    }
  }
  return findings;
}

function repoFullName(row: Record<string, unknown>): string | null {
  return (
    asString(row.full_name) ??
    asString(row.fullName) ??
    (asString(row.owner) && asString(row.name)
      ? `${asString(row.owner)}/${asString(row.name)}`
      : null)
  );
}

export function githubRepoNames(result: unknown): string[] {
  const names: string[] = [];
  for (const row of listFromResult(result)) {
    const name = repoFullName(row);
    if (name && !names.includes(name)) {
      names.push(name);
    }
    if (names.length >= GITHUB_REPO_CAP) {
      break;
    }
  }
  return names;
}

function prRepo(row: Record<string, unknown>): string | null {
  const repo = asRecord(row.repository) ?? asRecord(row.base);
  return (
    asString(row.repo) ??
    repoFullName(repo ?? {}) ??
    asString(
      asRecord(row.base)?.repo && asRecord(asRecord(row.base)?.repo)?.full_name
    ) ??
    null
  );
}

export function githubPrFindings(input: {
  checksByPr?: Map<string, unknown>;
  login: string | null;
  now: Date;
  result: unknown;
}): SweepFinding[] {
  const findings: SweepFinding[] = [];
  for (const row of listFromResult(input.result).slice(0, GITHUB_PR_CAP)) {
    const number = asString(row.number) ?? asString(row.pull_number);
    const repo = prRepo(row) ?? "repo";
    if (!number) {
      continue;
    }
    const title = asString(row.title) ?? `PR ${number}`;
    const updated = firstTime(row, ["updated_at", "updatedAt"]) ?? input.now;
    const href = asString(row.html_url) ?? asString(row.url) ?? undefined;
    const key = `${repo}#${number}`;
    const reviewers = Array.isArray(row.requested_reviewers)
      ? row.requested_reviewers
      : [];
    const waitingOnOwner = reviewers.some((reviewer) => {
      const login = asString(asRecord(reviewer)?.login) ?? asString(reviewer);
      return Boolean(
        input.login &&
          login &&
          login.toLowerCase() === input.login.toLowerCase()
      );
    });
    if (waitingOnOwner) {
      findings.push({
        detail: clip(`${repo} #${number}: ${title}`),
        href,
        label: "Review requested",
        proposedAction: {
          action: "draft",
          summary: `Review ${repo} #${number}`,
        },
        subject: `app:github:pr:${key}:review-requested`,
        urgency: 78,
      });
    }
    if (input.now.getTime() - updated.getTime() >= GITHUB_STALE_MS) {
      findings.push({
        detail: clip(
          `${repo} #${number}: ${title} · quiet for ${ageLabel(updated, input.now)}`
        ),
        href,
        label: "Pull request waiting",
        proposedAction: {
          action: "send_followup",
          summary: `Nudge the reviewer on ${repo} #${number}`,
        },
        subject: `app:github:pr:${key}:stale`,
        urgency: 66,
      });
    }
    const checks = input.checksByPr?.get(key);
    if (checks && checksFailed(checks)) {
      findings.push({
        detail: clip(`${repo} #${number}: ${title} · checks failing`),
        href,
        label: "Failing pull request checks",
        subject: `app:github:pr:${key}:failing-checks`,
        urgency: 88,
      });
    }
    if (findings.length >= SWEEP_FINDING_CAP) {
      break;
    }
  }
  return findings.slice(0, SWEEP_FINDING_CAP);
}

export function checksFailed(result: unknown): boolean {
  const rows = listFromResult(result);
  const extra = asRecord(unwrapAppData(result));
  const checkRuns = Array.isArray(extra?.check_runs) ? extra.check_runs : rows;
  return checkRuns.some((item) => {
    const row = asRecord(item);
    const conclusion = asString(row?.conclusion)?.toLowerCase();
    return conclusion === "failure" || conclusion === "timed_out";
  });
}

export function invoiceFindings(input: {
  now: Date;
  result: unknown;
  toolkit: "stripe" | "quickbooks" | "xero";
}): SweepFinding[] {
  const findings: SweepFinding[] = [];
  for (const row of listFromResult(input.result)) {
    const status = (
      asString(row.status) ??
      asString(row.Status) ??
      ""
    ).toLowerCase();
    if (status === "paid" || status === "void" || status === "draft") {
      continue;
    }
    const due =
      firstTime(row, ["due_date", "dueDate", "DueDate"]) ??
      parseTime(row.due_date);
    const amountDue = Number(
      row.amount_due ?? row.Balance ?? row.AmountDue ?? 1
    );
    if (Number.isFinite(amountDue) && amountDue <= 0) {
      continue;
    }
    const overdue = Boolean(due && due.getTime() < input.now.getTime());
    const open =
      status === "open" ||
      status === "authorised" ||
      status === "unpaid" ||
      !status;
    if (!(overdue || open)) {
      continue;
    }
    const id =
      asString(row.id) ??
      asString(row.Id) ??
      asString(row.InvoiceID) ??
      asString(row.number) ??
      asString(row.DocNumber);
    if (!id) {
      continue;
    }
    const labelName =
      asString(row.customer_name) ??
      asString(asRecord(row.CustomerRef)?.name) ??
      asString(asRecord(row.Contact)?.Name) ??
      asString(row.number) ??
      id;
    findings.push({
      detail: clip(
        `${labelName}${due ? ` · due ${due.toISOString().slice(0, 10)}` : ""}`
      ),
      href:
        asString(row.hosted_invoice_url) ??
        asString(row.invoice_pdf) ??
        undefined,
      label: overdue ? "Overdue invoice" : "Unpaid invoice",
      proposedAction: {
        action: "send_followup",
        summary: `Draft a payment reminder for ${labelName}`,
      },
      subject: `app:${input.toolkit}:invoice:${id}:${overdue ? "overdue" : "unpaid"}`,
      urgency: overdue ? 90 : 62,
    });
    if (findings.length >= SWEEP_FINDING_CAP) {
      break;
    }
  }
  return findings;
}

export function dealFindings(input: {
  now: Date;
  result: unknown;
}): SweepFinding[] {
  const findings: SweepFinding[] = [];
  for (const row of listFromResult(input.result)) {
    const props = asRecord(row.properties) ?? row;
    const stage = (
      asString(props.dealstage) ??
      asString(props.hs_deal_stage_probability) ??
      ""
    ).toLowerCase();
    if (/closedwon|closedlost|closed won|closed lost/.test(stage)) {
      continue;
    }
    const updated =
      firstTime(props, ["hs_lastmodifieddate", "notes_last_updated"]) ??
      firstTime(row, ["updatedAt"]);
    if (!updated || input.now.getTime() - updated.getTime() < DEAL_QUIET_MS) {
      continue;
    }
    const id = asString(row.id) ?? asString(props.hs_object_id);
    if (!id) {
      continue;
    }
    const name = asString(props.dealname) ?? asString(row.name) ?? "Deal";
    findings.push({
      detail: clip(`${name} · quiet for ${ageLabel(updated, input.now)}`),
      label: "Deal gone quiet",
      proposedAction: {
        action: "send_followup",
        summary: `Draft a follow-up for ${name}`,
      },
      subject: `app:hubspot:deal:${id}:quiet`,
      urgency: 56,
    });
    if (findings.length >= SWEEP_FINDING_CAP) {
      break;
    }
  }
  return findings;
}

const TONE_URGENCY: Record<DashboardTone, number> = {
  danger: 90,
  info: 40,
  neutral: 20,
  primary: 50,
  success: 10,
  violet: 35,
  warning: 65,
};

export function attentionToRanked(item: AttentionItem): RankedCheckInItem {
  return {
    detail: clip(item.detail),
    href: item.href,
    label: item.label,
    subject: item.subject,
    urgency: TONE_URGENCY[item.tone],
  };
}

export function rankCheckInItems(
  items: RankedCheckInItem[],
  cap = CHECK_IN_ITEM_CAP
): RankedCheckInItem[] {
  return items
    .map((item, index) => ({ index, item }))
    .sort((a, b) => b.item.urgency - a.item.urgency || a.index - b.index)
    .slice(0, cap)
    .map((entry) => entry.item);
}

export function mergeCheckInItems(input: {
  attention: AttentionItem[];
  findings: SweepFinding[];
}): RankedCheckInItem[] {
  return rankCheckInItems([
    ...input.attention.map(attentionToRanked),
    ...input.findings.map((finding) => ({
      ...finding,
      detail: clip(finding.detail),
    })),
  ]);
}

export function formatCheckInLines(items: RankedCheckInItem[]): string[] {
  if (items.length === 0) {
    return [];
  }
  return [
    "Needs attention, most urgent first:",
    ...items.map((item, index) => {
      const action = item.proposedAction
        ? ` Offer: ${item.proposedAction.summary}.`
        : "";
      const href = item.href ? ` (open: ${item.href})` : "";
      return `${index + 1}. ${item.label}: ${item.detail}${href}${action}`;
    }),
  ];
}

export function suggestionSubject(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return `suggestion:${slug || "general"}`;
}

export function freshSuggestionSubjects(
  keys: string[],
  surfacedAt: Map<string, Date>,
  now: Date
): Set<string> {
  const fresh = new Set<string>();
  for (const key of keys) {
    const at = surfacedAt.get(key);
    if (!at || now.getTime() - at.getTime() >= SUGGESTION_RESURFACE_MS) {
      fresh.add(key);
    }
  }
  return fresh;
}

export function approvalRequestForFinding(finding: SweepFinding): {
  action: string;
  payload?: Record<string, unknown>;
  reason: string;
  summary: string;
  toolName?: string;
} | null {
  const proposed = finding.proposedAction;
  if (!proposed) {
    return null;
  }
  return {
    action: proposed.action,
    payload: proposed.payload,
    reason: `The check-in found ${finding.label.toLowerCase()}: ${finding.detail}`,
    summary: proposed.summary,
    toolName: proposed.toolName,
  };
}

export const SWEPT_TOOLKIT_KEYS = [
  "gmail",
  "outlook",
  "googlecalendar",
  "trello",
  "asana",
  "clickup",
  "linear",
  "jira",
  "todoist",
  "github",
  "hubspot",
  "stripe",
  "quickbooks",
  "xero",
] as const;

export function unsweptConnectedToolkits(connected: string[]): string[] {
  return connected.filter((slug) => {
    const key = toolkitSlugKey(slug);
    return !(SWEPT_TOOLKIT_KEYS as readonly string[]).includes(key);
  });
}
