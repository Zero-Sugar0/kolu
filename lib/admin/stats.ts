import "server-only";

import { sql } from "drizzle-orm";
import { guestEmailSqlPattern } from "@/lib/constants";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import {
  type Alert,
  buildAlerts,
  cohortCell,
  type FeedItem,
  fillDays,
  mergeFeed,
  revenueFromSubscriptions,
  type SubscriptionRow,
} from "./metrics";

// Every loader here runs only inside the owner shell, after requirePlatformOwner().
// They read counts and recent rows, never message text or call transcripts.
// Guest sessions create a User row with a guest-* email. They are not
// sign-ups, so every count below leaves them out. The guest count is kept apart.

const GUEST = sql`${user.email} ~ ${guestEmailSqlPattern}`;
const REAL = sql`not (${GUEST})`;

function rowsOf<T>(result: unknown): T[] {
  return Array.from(result as Iterable<T>);
}

export type Totals = {
  accounts: number;
  verified: number;
  guests: number;
  newLast7Days: number;
  newPrev7Days: number;
  newLast30Days: number;
  onboarded: number;
  pendingDeletion: number;
};

export async function loadTotals(): Promise<Totals> {
  const [row] = await db
    .select({
      accounts: sql<number>`count(*) filter (where ${REAL})::int`,
      guests: sql<number>`count(*) filter (where ${GUEST})::int`,
      newLast7Days: sql<number>`count(*) filter (where ${REAL} and ${user.createdAt} > now() - interval '7 days')::int`,
      newLast30Days: sql<number>`count(*) filter (where ${REAL} and ${user.createdAt} > now() - interval '30 days')::int`,
      newPrev7Days: sql<number>`count(*) filter (where ${REAL} and ${user.createdAt} > now() - interval '14 days' and ${user.createdAt} <= now() - interval '7 days')::int`,
      onboarded: sql<number>`count(*) filter (where ${REAL} and ${user.onboardedAt} is not null)::int`,
      pendingDeletion: sql<number>`count(*) filter (where ${user.deletionRequestedAt} is not null)::int`,
      verified: sql<number>`count(*) filter (where ${REAL} and ${user.emailVerified})::int`,
    })
    .from(user);
  return {
    accounts: row?.accounts ?? 0,
    guests: row?.guests ?? 0,
    newLast7Days: row?.newLast7Days ?? 0,
    newLast30Days: row?.newLast30Days ?? 0,
    newPrev7Days: row?.newPrev7Days ?? 0,
    onboarded: row?.onboarded ?? 0,
    pendingDeletion: row?.pendingDeletion ?? 0,
    verified: row?.verified ?? 0,
  };
}

export type Revenue = ReturnType<typeof revenueFromSubscriptions> & {
  pastDue: number;
  cancelling: number;
};

export async function loadRevenue(): Promise<Revenue> {
  const rows = await db
    .select({ plan: user.subscriptionPlan, status: user.subscriptionStatus })
    .from(user)
    .where(sql`${user.subscriptionPlan} is not null`);
  const base = revenueFromSubscriptions(rows as SubscriptionRow[]);
  const [flags] = await db
    .select({
      cancelling: sql<number>`count(*) filter (where ${user.subscriptionCancelAtPeriodEnd})::int`,
      pastDue: sql<number>`count(*) filter (where ${user.subscriptionStatus} in ('past_due', 'unpaid'))::int`,
    })
    .from(user);
  return {
    ...base,
    cancelling: flags?.cancelling ?? 0,
    pastDue: flags?.pastDue ?? 0,
  };
}

export type Funnel = { label: string; count: number }[];

export async function loadFunnel(total: number): Promise<Funnel> {
  const result = await db.execute(sql`
    select
      count(*) filter (where u."emailVerified") ::int as verified,
      count(*) filter (where u."onboardedAt" is not null)::int as onboarded,
      count(*) filter (where exists (select 1 from "Chat" c where c."userId" = u.id))::int as chatted,
      count(*) filter (where exists (select 1 from "VoiceCall" v where v."userId" = u.id))::int as called,
      count(*) filter (where u."subscriptionPlan" is not null)::int as subscribed
    from "User" u
    where u."email" !~ ${guestEmailSqlPattern}
  `);
  const [row] = rowsOf<Record<string, number>>(result);
  return [
    { count: total, label: "Signed up" },
    { count: row?.verified ?? 0, label: "Confirmed email" },
    { count: row?.onboarded ?? 0, label: "Finished setup" },
    { count: row?.chatted ?? 0, label: "Used the agent" },
    { count: row?.called ?? 0, label: "Made a call" },
    { count: row?.subscribed ?? 0, label: "Subscribed" },
  ];
}

export type CohortRow = {
  week: Date;
  size: number;
  cells: (number | null)[];
};

export async function loadCohorts(now: Date): Promise<CohortRow[]> {
  const result = await db.execute(sql`
    select
      date_trunc('week', u."createdAt") as week,
      count(*)::int as size,
      count(*) filter (where exists (select 1 from "Chat" c where c."userId" = u.id and c."createdAt" >= u."createdAt" + interval '7 days' and c."createdAt" < u."createdAt" + interval '14 days'))::int as w1,
      count(*) filter (where exists (select 1 from "Chat" c where c."userId" = u.id and c."createdAt" >= u."createdAt" + interval '14 days' and c."createdAt" < u."createdAt" + interval '21 days'))::int as w2,
      count(*) filter (where exists (select 1 from "Chat" c where c."userId" = u.id and c."createdAt" >= u."createdAt" + interval '21 days' and c."createdAt" < u."createdAt" + interval '28 days'))::int as w3
    from "User" u
    where u."createdAt" > now() - interval '8 weeks'
      and u."email" !~ ${guestEmailSqlPattern}
    group by 1
    order by 1
  `);
  return rowsOf<Record<string, unknown>>(result).map((r) => {
    const week = new Date(r.week as string);
    const size = Number(r.size);
    const actives = [Number(r.w1), Number(r.w2), Number(r.w3)];
    return {
      cells: actives.map((active, i) => cohortCell(active, size, week, i, now)),
      size,
      week,
    };
  });
}

export async function loadDailyCalls(now: Date) {
  const result = await db.execute(sql`
    select to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') as day,
      count(*)::int as value
    from "VoiceCall"
    where "createdAt" > now() - interval '14 days'
    group by 1
  `);
  return fillDays(rowsOf<{ day: string; value: number }>(result), now, 14);
}

export async function loadDailyCost(now: Date) {
  const result = await db.execute(sql`
    select to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') as day,
      coalesce(sum("costUsd"), 0)::float as value
    from "UsageEvent"
    where "createdAt" > now() - interval '14 days'
    group by 1
  `);
  return fillDays(rowsOf<{ day: string; value: number }>(result), now, 14);
}

export async function loadAlerts(
  totals: Totals,
  revenue: Revenue
): Promise<Alert[]> {
  const result = await db.execute(sql`
    select
      (select count(*)::int from "BackgroundFailure" f where f."createdAt" > now() - interval '24 hours') as failures24h,
      (select count(*)::int from "VoiceCall" v where v."status" = 'failed' and v."createdAt" > now() - interval '24 hours') as "failedCalls24h",
      (select count(*)::int from "User" u where u."emailVerified" = false and u."email" !~ ${guestEmailSqlPattern} and u."createdAt" < now() - interval '3 days') as "unverifiedOver3Days"
  `);
  const [row] = rowsOf<Record<string, number>>(result);
  return buildAlerts({
    cancelling: revenue.cancelling,
    deletionRequested: totals.pendingDeletion,
    failedCalls24h: Number(row?.failedCalls24h ?? 0),
    failures24h: Number(row?.failures24h ?? 0),
    pastDue: revenue.pastDue,
    unverifiedOver3Days: Number(row?.unverifiedOver3Days ?? 0),
  });
}

// Newest first. Each source is capped, then the merged list is capped again.
// Emails are shown in full for now; masking is to be revisited.
export async function loadFeed(limit = 300): Promise<FeedItem[]> {
  const result = await db.execute(sql`
    (select 'signup' as kind, u."createdAt" as at, u.email as who, 'New account' as detail
       from "User" u
       where u."createdAt" > now() - interval '30 days' and u.email !~ ${guestEmailSqlPattern}
       order by u."createdAt" desc limit 150)
    union all
    (select 'call' as kind, v."createdAt" as at, coalesce(u.email, '') as who,
       v."direction" || ' · ' || v."status" || coalesce(' · ' || v."endedReason", '') as detail
       from "VoiceCall" v left join "User" u on u.id = v."userId"
       order by v."createdAt" desc limit 150)
    union all
    (select 'failure' as kind, f."createdAt" as at, coalesce(u.email, '') as who,
       f."source" || ': ' || left(f."error", 160) as detail
       from "BackgroundFailure" f left join "User" u on u.id = f."userId"
       order by f."createdAt" desc limit 150)
  `);
  const items = rowsOf<Record<string, unknown>>(result).map((r) => ({
    at: new Date(r.at as string),
    detail: String(r.detail ?? ""),
    kind: r.kind as FeedItem["kind"],
    who: String(r.who ?? ""),
  }));
  return mergeFeed(items, limit);
}
