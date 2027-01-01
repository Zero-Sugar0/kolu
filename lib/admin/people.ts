import "server-only";

import { sql } from "drizzle-orm";
import { guestEmailSqlPattern } from "@/lib/constants";
import { db } from "@/lib/db/queries";

// Owner queries for Accounts, one account, and Calls. Each runs only inside the
// owner shell. Calls show who called and how the call ended. Transcripts and
// phone numbers are not read here.

function rowsOf<T>(result: unknown): T[] {
  return Array.from(result as Iterable<T>);
}

export type AccountRow = {
  id: string;
  email: string;
  createdAt: Date;
  onboarded: boolean;
  verified: boolean;
  plan: string | null;
  status: string | null;
  chats: number;
  calls: number;
  missions: number;
};

export type AccountPage = { rows: AccountRow[]; total: number };

// Real accounts only, newest first. `q` matches part of the email, case-insensitively.
export async function loadAccounts(opts: {
  q: string;
  page: number;
  pageSize: number;
}): Promise<AccountPage> {
  const pattern = `%${opts.q.replace(/[%_\\]/g, "\\$&")}%`;
  const filter = opts.q ? sql`and u.email ilike ${pattern}` : sql``;
  const offset = (opts.page - 1) * opts.pageSize;

  const [countRow] = rowsOf<{ n: number }>(
    await db.execute(sql`
      select count(*)::int as n from "User" u
      where u.email !~ ${guestEmailSqlPattern} ${filter}
    `)
  );

  const result = await db.execute(sql`
    select
      u.id::text as id,
      u.email as email,
      u."createdAt" as "createdAt",
      u."onboardedAt" is not null as onboarded,
      u."emailVerified" as verified,
      u."subscriptionPlan" as plan,
      u."subscriptionStatus" as status,
      (select count(*)::int from "Chat" c where c."userId" = u.id) as chats,
      (select count(*)::int from "VoiceCall" v where v."userId" = u.id) as calls,
      (select count(*)::int from "Mission" m where m."userId" = u.id) as missions
    from "User" u
    where u.email !~ ${guestEmailSqlPattern} ${filter}
    order by u."createdAt" desc
    limit ${opts.pageSize} offset ${offset}
  `);

  return {
    rows: rowsOf<Record<string, unknown>>(result).map(toAccount),
    total: Number(countRow?.n ?? 0),
  };
}

function toAccount(r: Record<string, unknown>): AccountRow {
  return {
    calls: Number(r.calls),
    chats: Number(r.chats),
    createdAt: new Date(r.createdAt as string),
    email: String(r.email ?? ""),
    id: String(r.id),
    missions: Number(r.missions),
    onboarded: Boolean(r.onboarded),
    plan: (r.plan as string | null) ?? null,
    status: (r.status as string | null) ?? null,
    verified: Boolean(r.verified),
  };
}

export async function loadAccount(id: string): Promise<AccountRow | null> {
  const result = await db.execute(sql`
    select
      u.id::text as id,
      u.email as email,
      u."createdAt" as "createdAt",
      u."onboardedAt" is not null as onboarded,
      u."emailVerified" as verified,
      u."subscriptionPlan" as plan,
      u."subscriptionStatus" as status,
      (select count(*)::int from "Chat" c where c."userId" = u.id) as chats,
      (select count(*)::int from "VoiceCall" v where v."userId" = u.id) as calls,
      (select count(*)::int from "Mission" m where m."userId" = u.id) as missions
    from "User" u
    where u.id = ${id}::uuid and u.email !~ ${guestEmailSqlPattern}
    limit 1
  `);
  const [row] = rowsOf<Record<string, unknown>>(result);
  return row ? toAccount(row) : null;
}

export type CallRow = {
  id: string;
  createdAt: Date;
  email: string;
  direction: string;
  status: string;
  endedReason: string | null;
  durationSeconds: number | null;
};

export type CallPage = { rows: CallRow[]; total: number };

export async function loadCalls(opts: {
  page: number;
  pageSize: number;
}): Promise<CallPage> {
  const offset = (opts.page - 1) * opts.pageSize;
  const [countRow] = rowsOf<{ n: number }>(
    await db.execute(sql`select count(*)::int as n from "VoiceCall"`)
  );
  const result = await db.execute(sql`
    select
      v.id::text as id,
      v."createdAt" as "createdAt",
      coalesce(u.email, '') as email,
      v.direction as direction,
      v.status as status,
      v."endedReason" as "endedReason",
      v."durationSeconds" as "durationSeconds"
    from "VoiceCall" v
    left join "User" u on u.id = v."userId"
    order by v."createdAt" desc
    limit ${opts.pageSize} offset ${offset}
  `);
  return {
    rows: rowsOf<Record<string, unknown>>(result).map((r) => ({
      createdAt: new Date(r.createdAt as string),
      direction: String(r.direction),
      durationSeconds:
        r.durationSeconds === null ? null : Number(r.durationSeconds),
      email: String(r.email ?? ""),
      endedReason: (r.endedReason as string | null) ?? null,
      id: String(r.id),
      status: String(r.status),
    })),
    total: Number(countRow?.n ?? 0),
  };
}
