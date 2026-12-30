import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  ne,
  notLike,
  or,
  sql,
} from "drizzle-orm";
import { DECISION_MEMORY_KEY_PREFIX } from "@/lib/business/memory-policy";
import { db } from "@/lib/db/queries";
import {
  agentTimer,
  businessMemory,
  calendarEvent,
  composioTriggerEvent,
  knowledgeEntry,
  plan,
  planStep,
  task,
} from "@/lib/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;
export const WORKBOOK_PAGE_SIZE = 20;

export type WorkbookTabId =
  | "activity"
  | "autopilot"
  | "calendar"
  | "followups"
  | "knowledge"
  | "memory"
  | "plans"
  | "tasks";

function pageOffset(page: number) {
  return (Math.max(page, 1) - 1) * WORKBOOK_PAGE_SIZE;
}

function searchPattern(query: string | undefined) {
  const trimmed = query?.trim();
  return trimmed ? `%${trimmed}%` : null;
}

// Reads only the signed-in user's rows. Each query is filtered by userId, so
// the page never shows another user's work.
export async function getWorkbookData(
  userId: string,
  options: {
    page?: number;
    query?: string;
    status?: string;
    tab?: WorkbookTabId;
    when?: "all" | "future" | "past";
  } = {}
) {
  const tab = options.tab ?? "tasks";
  const page = options.page ?? 1;
  const pattern = searchPattern(options.query);
  const now = Date.now();
  const empty = {
    activity: [] as Awaited<ReturnType<typeof loadActivity>>["rows"],
    activityTotal: 0,
    events: [] as Awaited<ReturnType<typeof loadEvents>>["rows"],
    eventsTotal: 0,
    knowledge: [] as Awaited<ReturnType<typeof loadKnowledge>>["rows"],
    knowledgeTotal: 0,
    memory: [] as Awaited<ReturnType<typeof loadMemory>>["rows"],
    memoryTotal: 0,
    plans: [] as Awaited<ReturnType<typeof loadPlans>>["rows"],
    plansTotal: 0,
    steps: [] as Awaited<ReturnType<typeof loadSteps>>,
    tasks: [] as Awaited<ReturnType<typeof loadTasks>>["rows"],
    tasksTotal: 0,
    timers: [] as Awaited<ReturnType<typeof loadTimers>>,
  };

  if (tab === "tasks") {
    const tasks = await loadTasks(userId, page, pattern, options.status);
    const planIds = [
      ...new Set(tasks.rows.map((item) => item.planId).filter(Boolean)),
    ] as string[];
    const plans = planIds.length
      ? await db
          .select()
          .from(plan)
          .where(and(eq(plan.userId, userId), inArray(plan.id, planIds)))
      : [];
    return { ...empty, plans, tasks: tasks.rows, tasksTotal: tasks.total };
  }
  if (tab === "plans") {
    const plans = await loadPlans(userId, page, pattern, options.status);
    const steps = await loadSteps(
      userId,
      plans.rows.map((item) => item.id)
    );
    return { ...empty, plans: plans.rows, plansTotal: plans.total, steps };
  }
  if (tab === "memory") {
    const memory = await loadMemory(userId, page, pattern);
    return { ...empty, memory: memory.rows, memoryTotal: memory.total };
  }
  if (tab === "knowledge") {
    const knowledge = await loadKnowledge(userId, page, pattern);
    return {
      ...empty,
      knowledge: knowledge.rows,
      knowledgeTotal: knowledge.total,
    };
  }
  if (tab === "calendar") {
    const events = await loadEvents(
      userId,
      page,
      pattern,
      options.when ?? "all"
    );
    const timers = await loadTimers(userId, now);
    return {
      ...empty,
      events: events.rows,
      eventsTotal: events.total,
      timers,
    };
  }
  if (tab === "activity") {
    const activity = await loadActivity(userId, page, pattern, options.status);
    return {
      ...empty,
      activity: activity.rows,
      activityTotal: activity.total,
    };
  }
  return empty;
}

async function loadTasks(
  userId: string,
  page: number,
  pattern: string | null,
  status?: string
) {
  const conditions = [eq(task.userId, userId)];
  if (
    status === "open" ||
    status === "in_progress" ||
    status === "done" ||
    status === "cancelled"
  ) {
    conditions.push(eq(task.status, status));
  }
  if (pattern) {
    conditions.push(
      or(ilike(task.title, pattern), ilike(task.description, pattern)) ??
        sql`true`
    );
  }
  const where = and(...conditions);
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(task)
    .where(where);
  const rows = await db
    .select()
    .from(task)
    .where(where)
    .orderBy(
      sql`CASE WHEN ${task.status} in ('open', 'in_progress') THEN 0 ELSE 1 END`,
      desc(task.updatedAt)
    )
    .limit(WORKBOOK_PAGE_SIZE)
    .offset(pageOffset(page));
  return { rows, total: Number(countRow?.total ?? 0) };
}

async function loadPlans(
  userId: string,
  page: number,
  pattern: string | null,
  status?: string
) {
  const conditions = [eq(plan.userId, userId)];
  if (status === "active" || status === "completed" || status === "archived") {
    conditions.push(eq(plan.status, status));
  }
  if (pattern) {
    conditions.push(ilike(plan.objective, pattern));
  }
  const where = and(...conditions);
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(plan)
    .where(where);
  const rows = await db
    .select()
    .from(plan)
    .where(where)
    .orderBy(
      sql`CASE WHEN ${plan.status} = 'active' THEN 0 ELSE 1 END`,
      desc(plan.updatedAt)
    )
    .limit(WORKBOOK_PAGE_SIZE)
    .offset(pageOffset(page));
  return { rows, total: Number(countRow?.total ?? 0) };
}

function loadSteps(userId: string, planIds: string[]) {
  if (planIds.length === 0) {
    return Promise.resolve([]);
  }
  return db
    .select()
    .from(planStep)
    .where(and(eq(planStep.userId, userId), inArray(planStep.planId, planIds)))
    .orderBy(asc(planStep.position), asc(planStep.id));
}

async function loadMemory(
  userId: string,
  page: number,
  pattern: string | null
) {
  const conditions = [
    eq(businessMemory.userId, userId),
    notLike(businessMemory.key, `${DECISION_MEMORY_KEY_PREFIX}%`),
  ];
  if (pattern) {
    conditions.push(
      or(
        ilike(businessMemory.key, pattern),
        ilike(businessMemory.content, pattern)
      ) ?? sql`true`
    );
  }
  const where = and(...conditions);
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(businessMemory)
    .where(where);
  const rows = await db
    .select({
      autoSaved: businessMemory.autoSaved,
      content: businessMemory.content,
      id: businessMemory.id,
      key: businessMemory.key,
      kind: businessMemory.kind,
      source: businessMemory.source,
      updatedAt: businessMemory.updatedAt,
    })
    .from(businessMemory)
    .where(where)
    .orderBy(asc(businessMemory.kind), asc(businessMemory.key))
    .limit(WORKBOOK_PAGE_SIZE)
    .offset(pageOffset(page));
  return { rows, total: Number(countRow?.total ?? 0) };
}

async function loadKnowledge(
  userId: string,
  page: number,
  pattern: string | null
) {
  const conditions = [eq(knowledgeEntry.userId, userId)];
  if (pattern) {
    conditions.push(
      or(
        ilike(knowledgeEntry.title, pattern),
        ilike(knowledgeEntry.content, pattern)
      ) ?? sql`true`
    );
  }
  const where = and(...conditions);
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(knowledgeEntry)
    .where(where);
  const rows = await db
    .select({
      content: knowledgeEntry.content,
      id: knowledgeEntry.id,
      source: knowledgeEntry.source,
      tags: knowledgeEntry.tags,
      title: knowledgeEntry.title,
      updatedAt: knowledgeEntry.updatedAt,
    })
    .from(knowledgeEntry)
    .where(where)
    .orderBy(desc(knowledgeEntry.updatedAt))
    .limit(WORKBOOK_PAGE_SIZE)
    .offset(pageOffset(page));
  return { rows, total: Number(countRow?.total ?? 0) };
}

async function loadEvents(
  userId: string,
  page: number,
  pattern: string | null,
  when: "all" | "future" | "past"
) {
  const now = new Date();
  const conditions = [
    eq(calendarEvent.userId, userId),
    eq(calendarEvent.status, "active"),
  ];
  if (when === "future") {
    conditions.push(gte(calendarEvent.startsAt, now));
  } else if (when === "past") {
    conditions.push(lt(calendarEvent.startsAt, now));
  } else {
    conditions.push(
      gte(calendarEvent.startsAt, new Date(now.getTime() - 60 * DAY_MS))
    );
  }
  if (pattern) {
    conditions.push(
      or(
        ilike(calendarEvent.title, pattern),
        ilike(calendarEvent.notes, pattern)
      ) ?? sql`true`
    );
  }
  const where = and(...conditions);
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(calendarEvent)
    .where(where);
  const rows = await db
    .select()
    .from(calendarEvent)
    .where(where)
    .orderBy(
      sql`CASE WHEN ${calendarEvent.startsAt} >= ${now.toISOString()}::timestamptz THEN 0 ELSE 1 END`,
      asc(calendarEvent.startsAt)
    )
    .limit(100)
    .offset((Math.max(page, 1) - 1) * 100);
  return { rows, total: Number(countRow?.total ?? 0) };
}

function loadTimers(userId: string, now: number) {
  return db
    .select()
    .from(agentTimer)
    .where(
      and(
        eq(agentTimer.userId, userId),
        ne(agentTimer.kind, "arm"),
        or(
          inArray(agentTimer.status, ["scheduling", "scheduled", "firing"]),
          gte(agentTimer.firedAt, new Date(now - 14 * DAY_MS))
        )
      )
    )
    .orderBy(asc(agentTimer.fireAt))
    .limit(300);
}

async function loadActivity(
  userId: string,
  page: number,
  pattern: string | null,
  status?: string
) {
  const conditions = [eq(composioTriggerEvent.userId, userId)];
  if (
    status === "pending" ||
    status === "queued" ||
    status === "processing" ||
    status === "processed" ||
    status === "halted" ||
    status === "failed"
  ) {
    conditions.push(eq(composioTriggerEvent.status, status));
  }
  if (pattern) {
    conditions.push(ilike(composioTriggerEvent.triggerSlug, pattern));
  }
  const where = and(...conditions);
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(composioTriggerEvent)
    .where(where);
  const rows = await db
    .select({
      chatId: composioTriggerEvent.chatId,
      createdAt: composioTriggerEvent.createdAt,
      error: composioTriggerEvent.error,
      id: composioTriggerEvent.id,
      result: composioTriggerEvent.result,
      status: composioTriggerEvent.status,
      triggerSlug: composioTriggerEvent.triggerSlug,
    })
    .from(composioTriggerEvent)
    .where(where)
    .orderBy(desc(composioTriggerEvent.createdAt))
    .limit(WORKBOOK_PAGE_SIZE)
    .offset(pageOffset(page));
  return { rows, total: Number(countRow?.total ?? 0) };
}

export type WorkbookData = Awaited<ReturnType<typeof getWorkbookData>>;
