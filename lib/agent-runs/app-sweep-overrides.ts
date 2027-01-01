import "server-only";

import {
  asRecord,
  asString,
  calendarFindings,
  dealFindings,
  githubPrFindings,
  githubRepoNames,
  invoiceFindings,
  type SweepFinding,
  taskFindings,
  unansweredMailFindings,
  unwrapAppData,
} from "@/lib/agent-runs/app-sweep-rules";
import { toolkitSlugKey } from "@/lib/apps-slug";

export type SweepExecute = (
  tool: string,
  args: Record<string, unknown>
) => Promise<unknown>;

export type OverrideSweep = {
  run: (input: {
    execute: SweepExecute;
    now: Date;
    timeZone: string;
  }) => Promise<SweepFinding[]>;
  toolkit: string;
};

async function safe(
  execute: SweepExecute,
  tool: string,
  args: Record<string, unknown>
): Promise<unknown> {
  try {
    return await execute(tool, args);
  } catch {
    return { error: "sweep call failed" };
  }
}

function ownerEmailFromProfile(result: unknown): string | null {
  const data = asRecord(unwrapAppData(result)) ?? asRecord(result);
  return (
    asString(data?.emailAddress) ??
    asString(data?.email) ??
    asString(data?.mail) ??
    asString(asRecord(data?.user)?.email) ??
    null
  );
}

async function gmailSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const profile = await safe(input.execute, "GMAIL_GET_PROFILE", {
    user_id: "me",
  });
  const listed = await safe(input.execute, "GMAIL_LIST_THREADS", {
    max_results: 15,
    query:
      "in:inbox -category:promotions -category:social -category:updates newer_than:14d",
    user_id: "me",
    verbose: true,
  });
  return unansweredMailFindings({
    now: input.now,
    ownerEmail: ownerEmailFromProfile(profile),
    result: listed,
    toolkit: "gmail",
  });
}

async function outlookMailSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const profile = await safe(input.execute, "OUTLOOK_GET_PROFILE", {
    user_id: "me",
  });
  const since = new Date(
    input.now.getTime() - 14 * 24 * 3_600_000
  ).toISOString();
  const listed = await safe(input.execute, "OUTLOOK_QUERY_EMAILS", {
    filter: `receivedDateTime ge ${since}`,
    folder: "inbox",
    orderby: "receivedDateTime desc",
    select: [
      "id",
      "subject",
      "from",
      "receivedDateTime",
      "conversationId",
      "webLink",
      "categories",
      "inferenceClassification",
      "internetMessageHeaders",
    ],
    top: 25,
  });
  return unansweredMailFindings({
    now: input.now,
    ownerEmail: ownerEmailFromProfile(profile),
    result: listed,
    toolkit: "outlook",
  });
}

async function googleCalendarSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const end = new Date(input.now.getTime() + 4 * 3_600_000).toISOString();
  const listed = await safe(input.execute, "GOOGLECALENDAR_FIND_EVENT", {
    calendar_id: "primary",
    max_results: 20,
    single_events: true,
    time_max: end,
    time_min: input.now.toISOString(),
  });
  return calendarFindings({
    now: input.now,
    result: listed,
    toolkit: "googlecalendar",
  });
}

async function outlookCalendarSweep(input: {
  execute: SweepExecute;
  now: Date;
  timeZone: string;
}): Promise<SweepFinding[]> {
  const end = new Date(input.now.getTime() + 4 * 3_600_000).toISOString();
  const listed = await safe(input.execute, "OUTLOOK_GET_CALENDAR_VIEW", {
    end_datetime: end,
    start_datetime: input.now.toISOString(),
    timezone: input.timeZone,
    top: 20,
  });
  return calendarFindings({
    now: input.now,
    result: listed,
    toolkit: "outlook",
  });
}

async function linearSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const listed = await safe(input.execute, "LINEAR_LIST_LINEAR_ISSUES", {
    assignee_id: "me",
    first: 40,
  });
  return taskFindings({ now: input.now, result: listed, toolkit: "linear" });
}

async function trelloSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const listed = await safe(
    input.execute,
    "TRELLO_GET_MEMBERS_CARDS_BY_ID_MEMBER",
    {
      fields: "name,due,closed,dateLastActivity,shortUrl,id",
      filter: "open",
      idMember: "me",
      limit: "40",
    }
  );
  return taskFindings({ now: input.now, result: listed, toolkit: "trello" });
}

async function asanaSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const me = await safe(input.execute, "ASANA_GET_CURRENT_USER", {});
  const data = asRecord(unwrapAppData(me)) ?? asRecord(me);
  const workspaces = Array.isArray(data?.workspaces) ? data.workspaces : [];
  const first = asRecord(workspaces[0]);
  const workspace = asString(first?.gid) ?? asString(data?.gid);
  if (!workspace) {
    return [];
  }
  const listed = await safe(input.execute, "ASANA_GET_MULTIPLE_TASKS", {
    assignee: "me",
    completed_since: "now",
    limit: 40,
    opt_fields: ["name", "due_on", "modified_at", "completed", "permalink_url"],
    workspace,
  });
  return taskFindings({ now: input.now, result: listed, toolkit: "asana" });
}

async function clickupSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const teams = await safe(
    input.execute,
    "CLICKUP_GET_AUTHORIZED_TEAMS_WORKSPACES",
    {}
  );
  const data = asRecord(unwrapAppData(teams)) ?? asRecord(teams);
  const list = Array.isArray(data?.teams) ? data.teams : [];
  const teamId = asString(asRecord(list[0])?.id);
  const user = await safe(input.execute, "CLICKUP_GET_AUTHORIZED_USER", {});
  const userId = asString(
    asRecord(asRecord(unwrapAppData(user))?.user)?.id ??
      asRecord(unwrapAppData(user))?.id
  );
  if (!teamId) {
    return [];
  }
  const listed = await safe(input.execute, "CLICKUP_GET_FILTERED_TEAM_TASKS", {
    assignees: userId ? [userId] : undefined,
    include_closed: false,
    team_Id: teamId,
  });
  return taskFindings({ now: input.now, result: listed, toolkit: "clickup" });
}

async function jiraSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const listed = await safe(input.execute, "JIRA_SEARCH_ISSUES", {
    assignee: "currentUser()",
    jql: "assignee = currentUser() AND statusCategory != Done ORDER BY duedate ASC",
    max_results: 30,
  });
  return taskFindings({ now: input.now, result: listed, toolkit: "jira" });
}

async function todoistSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const listed = await safe(input.execute, "TODOIST_FILTER_TASKS", {
    limit: 40,
    query: "overdue | today | overdue",
  });
  if (listLooksEmpty(listed)) {
    const fallback = await safe(input.execute, "TODOIST_GET_ALL_TASKS", {
      limit: 40,
    });
    return taskFindings({
      now: input.now,
      result: fallback,
      toolkit: "todoist",
    });
  }
  return taskFindings({ now: input.now, result: listed, toolkit: "todoist" });
}

function listLooksEmpty(result: unknown): boolean {
  const data = unwrapAppData(result);
  return data === null || data === undefined;
}

async function githubSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const me = await safe(input.execute, "GITHUB_GET_THE_AUTHENTICATED_USER", {});
  const login = asString(
    asRecord(unwrapAppData(me))?.login ?? asRecord(me)?.login
  );
  const repos = await safe(
    input.execute,
    "GITHUB_LIST_REPOSITORIES_FOR_THE_AUTHENTICATED_USER",
    { direction: "desc", per_page: 8, sort: "pushed" }
  );
  githubRepoNames(repos);
  const prs = await safe(input.execute, "GITHUB_FIND_PULL_REQUESTS", {
    for_authenticated_user: true,
    per_page: 12,
    state: "open",
  });
  return githubPrFindings({
    login,
    now: input.now,
    result: prs,
  });
}

async function hubspotSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const listed = await safe(input.execute, "HUBSPOT_LIST_DEALS", {
    archived: false,
    limit: 30,
    properties: ["dealname", "dealstage", "hs_lastmodifieddate", "closedate"],
  });
  return dealFindings({ now: input.now, result: listed });
}

async function stripeSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const listed = await safe(input.execute, "STRIPE_LIST_INVOICES", {
    limit: 20,
    status: "open",
  });
  return invoiceFindings({
    now: input.now,
    result: listed,
    toolkit: "stripe",
  });
}

async function quickbooksSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const listed = await safe(input.execute, "QUICKBOOKS_QUERY_INVOICES", {
    max_results: 20,
    status: "Unpaid",
  });
  return invoiceFindings({
    now: input.now,
    result: listed,
    toolkit: "quickbooks",
  });
}

async function xeroSweep(input: {
  execute: SweepExecute;
  now: Date;
}): Promise<SweepFinding[]> {
  const listed = await safe(input.execute, "XERO_LIST_INVOICES", {
    Statuses: "AUTHORISED",
    where: 'Type=="ACCREC"',
  });
  return invoiceFindings({
    now: input.now,
    result: listed,
    toolkit: "xero",
  });
}

export const OVERRIDE_SWEEPS: OverrideSweep[] = [
  { run: gmailSweep, toolkit: "gmail" },
  { run: outlookMailSweep, toolkit: "outlook" },
  { run: googleCalendarSweep, toolkit: "googlecalendar" },
  { run: outlookCalendarSweep, toolkit: "outlook" },
  { run: linearSweep, toolkit: "linear" },
  { run: trelloSweep, toolkit: "trello" },
  { run: asanaSweep, toolkit: "asana" },
  { run: clickupSweep, toolkit: "clickup" },
  { run: jiraSweep, toolkit: "jira" },
  { run: todoistSweep, toolkit: "todoist" },
  { run: githubSweep, toolkit: "github" },
  { run: hubspotSweep, toolkit: "hubspot" },
  { run: stripeSweep, toolkit: "stripe" },
  { run: quickbooksSweep, toolkit: "quickbooks" },
  { run: xeroSweep, toolkit: "xero" },
];

export function overrideSweepsFor(toolkit: string): OverrideSweep[] {
  const key = toolkitSlugKey(toolkit);
  return OVERRIDE_SWEEPS.filter(
    (entry) => toolkitSlugKey(entry.toolkit) === key
  );
}
