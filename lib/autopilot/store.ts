import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";
import {
  type AutopilotStatus,
  summarizeAutopilot,
} from "@/lib/autopilot/status";
import { db } from "@/lib/db/queries";
import { autopilot, autopilotLead, autopilotTouch } from "@/lib/db/schema";

// Autopilots for one owner: creating one, and reading each one's status. Every query is limited to
// the owner's own rows.

export type CreateAutopilotInput = {
  channels: string[];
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
      channels: input.channels,
      deadline: input.deadline,
      goal: input.goal,
      kind: "leads",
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
        goal: row.goal,
        id: row.id,
        name: row.name,
        status: row.status,
        target: row.target,
      },
      leads: own,
      now,
      touches: touches.filter((touch) => ownIds.has(touch.leadId)),
    });
  });
}
