import "server-only";

import { type AnyColumn, and, eq, gte, lt, type SQL, sql } from "drizzle-orm";
import { gridFrom } from "@/lib/dashboard/analysis";
import type { DashboardRange } from "@/lib/dashboard/types";
import { db } from "@/lib/db/queries";
import { chat, message, voiceCall } from "@/lib/db/schema";

// Counts for the dashboard, computed in the database. Nothing is read row by row, so no period is
// cut short by a row limit, and every day or hour is counted in the owner's time zone.

// A period: from `start`, and before `end` when there is one.
export type Period = { end?: Date; start: Date };

export type Activity = {
  buckets: Map<string, number>;
  grid: number[][];
  total: number;
};

export type CallActivity = Activity & {
  outbound: number;
  outcomes: Map<string, number>;
  seconds: number;
};

// The owner's local time for a column. voiceCall.startedAt carries its zone. message.createdAt is
// stored as UTC without one, so it is read as UTC first.
function localTime(column: AnyColumn, zone: string, storedAsUtc: boolean): SQL {
  return storedAsUtc
    ? sql`timezone(${zone}::text, timezone('UTC', ${column}))`
    : sql`timezone(${zone}::text, ${column})`;
}

function bucketKey(
  column: AnyColumn,
  range: DashboardRange,
  zone: string,
  storedAsUtc: boolean
): SQL<string> {
  const format = range === "today" ? "HH24" : "YYYY-MM-DD";
  return sql<string>`to_char(${localTime(column, zone, storedAsUtc)}, ${format}::text)`;
}

function bucketMap(rows: { key: string; n: number }[]): Map<string, number> {
  return new Map(rows.map((row) => [row.key, Number(row.n)]));
}

export async function callActivity(input: {
  period: Period;
  range: DashboardRange;
  userId: string;
  zone: string;
}): Promise<CallActivity> {
  const { period, range, userId, zone } = input;
  const where = and(
    eq(voiceCall.userId, userId),
    gte(voiceCall.startedAt, period.start),
    period.end ? lt(voiceCall.startedAt, period.end) : undefined
  );
  const [totals] = await db
    .select({
      outbound: sql<number>`count(*) filter (where ${voiceCall.direction} = 'outbound')::int`,
      seconds: sql<number>`coalesce(sum(${voiceCall.durationSeconds}), 0)::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(voiceCall)
    .where(where);
  const outcomeRows = await db
    .select({ n: sql<number>`count(*)::int`, status: voiceCall.status })
    .from(voiceCall)
    .where(where)
    .groupBy(voiceCall.status);
  const bucketRows = await db
    .select({
      key: bucketKey(voiceCall.startedAt, range, zone, false),
      n: sql<number>`count(*)::int`,
    })
    .from(voiceCall)
    .where(where)
    .groupBy(sql`1`);
  const gridRows = await db
    .select({
      hour: sql<number>`extract(hour from ${localTime(voiceCall.startedAt, zone, false)})::int`,
      isoWeekday: sql<number>`extract(isodow from ${localTime(voiceCall.startedAt, zone, false)})::int`,
      n: sql<number>`count(*)::int`,
    })
    .from(voiceCall)
    .where(where)
    .groupBy(sql`1`, sql`2`);
  return {
    buckets: bucketMap(bucketRows),
    grid: gridFrom(gridRows),
    outbound: Number(totals?.outbound ?? 0),
    outcomes: new Map(outcomeRows.map((row) => [row.status, Number(row.n)])),
    seconds: Number(totals?.seconds ?? 0),
    total: Number(totals?.total ?? 0),
  };
}

export async function messageActivity(input: {
  period: Period;
  range: DashboardRange;
  userId: string;
  zone: string;
}): Promise<Activity> {
  const { period, range, userId, zone } = input;
  const where = and(
    eq(chat.userId, userId),
    gte(message.createdAt, period.start),
    period.end ? lt(message.createdAt, period.end) : undefined
  );
  const [totals] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(message)
    .innerJoin(chat, eq(chat.id, message.chatId))
    .where(where);
  const bucketRows = await db
    .select({
      key: bucketKey(message.createdAt, range, zone, true),
      n: sql<number>`count(*)::int`,
    })
    .from(message)
    .innerJoin(chat, eq(chat.id, message.chatId))
    .where(where)
    .groupBy(sql`1`);
  const local = localTime(message.createdAt, zone, true);
  const gridRows = await db
    .select({
      hour: sql<number>`extract(hour from ${local})::int`,
      isoWeekday: sql<number>`extract(isodow from ${local})::int`,
      n: sql<number>`count(*)::int`,
    })
    .from(message)
    .innerJoin(chat, eq(chat.id, message.chatId))
    .where(where)
    .groupBy(sql`1`, sql`2`);
  return {
    buckets: bucketMap(bucketRows),
    grid: gridFrom(gridRows),
    total: Number(totals?.total ?? 0),
  };
}
