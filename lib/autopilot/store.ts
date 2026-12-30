import { randomUUID } from "node:crypto";
import "server-only";

import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import {
  contactDecision,
  type LeadStatus,
  leadKey,
  statusForScore,
} from "@/lib/autopilot/rules";
import {
  type AutopilotStatus,
  summarizeAutopilot,
} from "@/lib/autopilot/status";
import { db } from "@/lib/db/queries";
import { autopilot, autopilotLead, autopilotTouch } from "@/lib/db/schema";

// Autopilots for one owner: creating one, and reading each one's status. Every query is limited to
// the owner's own rows.

export type CreateAutopilotInput = {
  budgetCents?: number;
  channels: string[];
  kind: string;
  deadline: Date | null;
  goal: string;
  name: string;
  profile: Record<string, unknown>;
  target: number;
};

export async function createAutopilot(
  userId: string,
  input: CreateAutopilotInput
) {
  const [row] = await db
    .insert(autopilot)
    .values({
      budgetCents: input.budgetCents ?? 0,
      channels: input.channels,
      deadline: input.deadline,
      goal: input.goal,
      kind: input.kind,
      name: input.name,
      profile: input.profile,
      target: input.target,
      userId,
    })
    .returning({ id: autopilot.id });
  return row.id;
}

export async function loadAutopilotStatuses(
  userId: string,
  onlyId?: string
): Promise<AutopilotStatus[]> {
  const rows = await db
    .select()
    .from(autopilot)
    .where(
      and(
        eq(autopilot.userId, userId),
        onlyId ? eq(autopilot.id, onlyId) : undefined
      )
    )
    .orderBy(desc(autopilot.createdAt))
    .limit(20);
  if (rows.length === 0) {
    return [];
  }
  const ids = rows.map((row) => row.id);
  const leads = await db
    .select({
      autopilotId: autopilotLead.autopilotId,
      company: autopilotLead.company,
      id: autopilotLead.id,
      name: autopilotLead.name,
      score: autopilotLead.score,
      status: autopilotLead.status,
      title: autopilotLead.title,
    })
    .from(autopilotLead)
    .where(
      and(
        eq(autopilotLead.userId, userId),
        inArray(autopilotLead.autopilotId, ids)
      )
    );
  const leadIds = leads.map((lead) => lead.id);
  const touches = leadIds.length
    ? await db
        .select({
          leadId: autopilotTouch.leadId,
          replyAt: autopilotTouch.replyAt,
          sentAt: autopilotTouch.sentAt,
        })
        .from(autopilotTouch)
        .where(
          and(
            eq(autopilotTouch.userId, userId),
            inArray(autopilotTouch.leadId, leadIds)
          )
        )
    : [];

  const now = new Date();
  return rows.map((row) => {
    const own = leads.filter((lead) => lead.autopilotId === row.id);
    const ownIds = new Set(own.map((lead) => lead.id));
    return summarizeAutopilot({
      autopilot: {
        budgetCents: row.budgetCents,
        goal: row.goal,
        id: row.id,
        kind: row.kind,
        lastReport: row.lastReport,
        name: row.name,
        spentCents: row.spentCents,
        status: row.status,
        target: row.target,
      },
      leads: own,
      now,
      touches: touches.filter((touch) => ownIds.has(touch.leadId)),
    });
  });
}

export type NewLead = {
  company?: string | null;
  domain?: string | null;
  email?: string | null;
  name: string;
  source: string;
  title?: string | null;
};

// Adds leads to an autopilot. A lead already held for this owner, under the same key, is not added
// again, so nobody is contacted twice because two searches found them.
export async function addLeads(
  userId: string,
  autopilotId: string,
  leads: NewLead[]
) {
  const keyed = leads.map((lead) => ({ key: leadKey(lead), lead }));
  const keys = keyed.map((item) => item.key);
  const known = keys.length
    ? await db
        .select({ leadKey: autopilotLead.leadKey })
        .from(autopilotLead)
        .where(
          and(
            eq(autopilotLead.userId, userId),
            inArray(autopilotLead.leadKey, keys)
          )
        )
    : [];
  const seen = new Set(known.map((row) => row.leadKey));
  const fresh = keyed.filter((item) => !seen.has(item.key));
  const batch = new Map<string, (typeof fresh)[number]>();
  for (const item of fresh) {
    batch.set(item.key, item);
  }
  const rows = [...batch.values()];
  if (rows.length > 0) {
    await db
      .insert(autopilotLead)
      .values(
        rows.map(({ key, lead }) => ({
          autopilotId,
          company: lead.company ?? null,
          domain: lead.domain ?? null,
          email: lead.email ?? null,
          leadKey: key,
          name: lead.name,
          source: lead.source,
          status: "new" as const,
          title: lead.title ?? null,
          userId,
        }))
      )
      .onConflictDoNothing();
  }
  return { added: rows.length, skipped: leads.length - rows.length };
}

export async function setLeadScore(
  userId: string,
  leadId: string,
  score: number,
  reasons: string[]
) {
  await db
    .update(autopilotLead)
    .set({
      profile: { reasons },
      score,
      status: statusForScore(score),
      updatedAt: new Date(),
    })
    .where(and(eq(autopilotLead.id, leadId), eq(autopilotLead.userId, userId)));
}

export async function setLeadStatus(
  userId: string,
  leadId: string,
  status: string
): Promise<boolean> {
  const updated = await db
    .update(autopilotLead)
    .set({
      status: status as (typeof autopilotLead.$inferInsert)["status"],
      updatedAt: new Date(),
    })
    .where(and(eq(autopilotLead.id, leadId), eq(autopilotLead.userId, userId)))
    .returning({ id: autopilotLead.id });
  return updated.length > 0;
}

// Records a message that was sent. The contact rules are checked here, on the server, so a send that
// breaks them is refused whatever the agent decided.
export async function recordTouch(
  userId: string,
  input: {
    body: string;
    channel: string;
    leadId: string;
    providerRef?: string | null;
    sentAt?: Date;
    subject?: string | null;
  }
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const [lead] = await db
    .select()
    .from(autopilotLead)
    .where(
      and(eq(autopilotLead.id, input.leadId), eq(autopilotLead.userId, userId))
    )
    .limit(1);
  if (!lead) {
    return { ok: false, reason: "No lead has that id." };
  }
  const sent = await db
    .select({ sentAt: autopilotTouch.sentAt })
    .from(autopilotTouch)
    .where(
      and(eq(autopilotTouch.leadId, lead.id), eq(autopilotTouch.userId, userId))
    )
    .orderBy(desc(autopilotTouch.sentAt));
  const decision = contactDecision({
    channelAddress: lead.email,
    lastSentAt: sent[0]?.sentAt ?? null,
    now: new Date(),
    status: lead.status as LeadStatus,
    touches: sent.length,
  });
  if (!decision.allowed) {
    return { ok: false, reason: decision.reason };
  }
  const sentAt = input.sentAt ?? new Date();
  await db.insert(autopilotTouch).values({
    body: input.body,
    channel: input.channel,
    leadId: lead.id,
    providerRef: input.providerRef ?? null,
    sentAt,
    subject: input.subject ?? null,
    userId,
  });
  await db
    .update(autopilotLead)
    .set({ status: "contacted", updatedAt: new Date() })
    .where(eq(autopilotLead.id, lead.id));
  return { ok: true };
}

export function leadsForCycle(userId: string, autopilotId: string) {
  return db
    .select({
      email: autopilotLead.email,
      id: autopilotLead.id,
      name: autopilotLead.name,
      score: autopilotLead.score,
      status: autopilotLead.status,
    })
    .from(autopilotLead)
    .where(
      and(
        eq(autopilotLead.userId, userId),
        eq(autopilotLead.autopilotId, autopilotId)
      )
    );
}

export async function markAutopilotRun(
  userId: string,
  autopilotId: string,
  at: Date,
  report?: string
) {
  await db
    .update(autopilot)
    .set({
      lastRunAt: at,
      updatedAt: at,
      ...(report === undefined ? {} : { lastReport: report }),
    })
    .where(and(eq(autopilot.id, autopilotId), eq(autopilot.userId, userId)));
}

export async function setAutopilotStatus(
  userId: string,
  autopilotId: string,
  status: "active" | "paused" | "stopped" | "completed"
): Promise<boolean> {
  const updated = await db
    .update(autopilot)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(autopilot.id, autopilotId), eq(autopilot.userId, userId)))
    .returning({ id: autopilot.id });
  return updated.length > 0;
}

export async function updateAutopilot(
  userId: string,
  autopilotId: string,
  patch: {
    budgetCents?: number;
    deadline?: Date | null;
    goal?: string;
    name?: string;
    target?: number;
  }
): Promise<boolean> {
  const fields: {
    budgetCents?: number;
    deadline?: Date | null;
    goal?: string;
    name?: string;
    target?: number;
    updatedAt: Date;
  } = { updatedAt: new Date() };
  if (patch.budgetCents !== undefined) {
    fields.budgetCents = patch.budgetCents;
  }
  if (patch.deadline !== undefined) {
    fields.deadline = patch.deadline;
  }
  if (patch.goal !== undefined) {
    fields.goal = patch.goal;
  }
  if (patch.name !== undefined) {
    fields.name = patch.name;
  }
  if (patch.target !== undefined) {
    fields.target = patch.target;
  }
  const updated = await db
    .update(autopilot)
    .set(fields)
    .where(and(eq(autopilot.id, autopilotId), eq(autopilot.userId, userId)))
    .returning({ id: autopilot.id });
  return updated.length > 0;
}

export async function deleteAutopilot(
  userId: string,
  autopilotId: string
): Promise<boolean> {
  const deleted = await db
    .delete(autopilot)
    .where(and(eq(autopilot.id, autopilotId), eq(autopilot.userId, userId)))
    .returning({ id: autopilot.id });
  return deleted.length > 0;
}

// Adds the cost of a run to what the autopilot has spent so far.
export async function addSpend(
  userId: string,
  autopilotId: string,
  cents: number
) {
  if (cents <= 0) {
    return;
  }
  await db
    .update(autopilot)
    .set({
      spentCents: sql`${autopilot.spentCents} + ${cents}`,
      updatedAt: new Date(),
    })
    .where(and(eq(autopilot.id, autopilotId), eq(autopilot.userId, userId)));
}

// Records a reply from a lead to the latest message sent to it, and marks the lead as replied.
export async function recordReply(
  userId: string,
  input: { leadId: string; replyAt?: Date; text: string }
): Promise<{ ok: true; name: string } | { ok: false; reason: string }> {
  const [lead] = await db
    .select({ id: autopilotLead.id, name: autopilotLead.name })
    .from(autopilotLead)
    .where(
      and(eq(autopilotLead.id, input.leadId), eq(autopilotLead.userId, userId))
    )
    .limit(1);
  if (!lead) {
    return { ok: false, reason: "No lead has that id." };
  }
  const [latest] = await db
    .select({ id: autopilotTouch.id })
    .from(autopilotTouch)
    .where(
      and(eq(autopilotTouch.leadId, lead.id), eq(autopilotTouch.userId, userId))
    )
    .orderBy(desc(autopilotTouch.sentAt))
    .limit(1);
  if (!latest) {
    return { ok: false, reason: "No message has been sent to this lead yet." };
  }
  const replyAt = input.replyAt ?? new Date();
  await db
    .update(autopilotTouch)
    .set({ replyAt, replyText: input.text.slice(0, 4000) })
    .where(eq(autopilotTouch.id, latest.id));
  await db
    .update(autopilotLead)
    .set({ status: "replied", updatedAt: replyAt })
    .where(eq(autopilotLead.id, lead.id));
  const { matchAutopilotReply } = await import("@/lib/followups/reply");
  await matchAutopilotReply({
    leadId: lead.id,
    text: input.text,
    userId,
  }).catch(() => undefined);
  return { name: lead.name, ok: true };
}

// Every lead of one autopilot, with the fields the owner can change.
export function loadAutopilotLeads(userId: string, autopilotId: string) {
  return db
    .select({
      company: autopilotLead.company,
      email: autopilotLead.email,
      id: autopilotLead.id,
      name: autopilotLead.name,
      score: autopilotLead.score,
      source: autopilotLead.source,
      status: autopilotLead.status,
      title: autopilotLead.title,
    })
    .from(autopilotLead)
    .where(
      and(
        eq(autopilotLead.userId, userId),
        eq(autopilotLead.autopilotId, autopilotId)
      )
    )
    .orderBy(desc(autopilotLead.score))
    .limit(500);
}

// The owner's edits to a lead. Only the fields given are changed.
export async function updateLeadDetails(
  userId: string,
  leadId: string,
  fields: {
    company?: string | null;
    email?: string | null;
    name?: string;
    title?: string | null;
  }
): Promise<boolean> {
  const updated = await db
    .update(autopilotLead)
    .set({ ...fields, updatedAt: new Date() })
    .where(and(eq(autopilotLead.id, leadId), eq(autopilotLead.userId, userId)))
    .returning({ id: autopilotLead.id });
  return updated.length > 0;
}

// A cycle holds the autopilot's lease while it runs, so a scheduled run and a manual run cannot both
// spend the same budget. A lease past its end (a run that crashed) can be taken again. The claim
// returns a token; only the holder of that token can release the lease.
export async function claimLease(
  userId: string,
  autopilotId: string,
  now: Date,
  until: Date
): Promise<string | null> {
  const token = randomUUID();
  const rows = await db
    .update(autopilot)
    .set({ leaseToken: token, leaseUntil: until })
    .where(
      and(
        eq(autopilot.id, autopilotId),
        eq(autopilot.userId, userId),
        eq(autopilot.status, "active"),
        or(isNull(autopilot.leaseUntil), lt(autopilot.leaseUntil, now))
      )
    )
    .returning({ id: autopilot.id });
  return rows.length === 1 ? token : null;
}

export async function releaseLease(
  userId: string,
  autopilotId: string,
  token: string
): Promise<void> {
  await db
    .update(autopilot)
    .set({ leaseToken: null, leaseUntil: null })
    .where(
      and(
        eq(autopilot.id, autopilotId),
        eq(autopilot.userId, userId),
        eq(autopilot.leaseToken, token)
      )
    );
}
