import "server-only";

import type { ToolSet } from "ai";
import { and, desc, eq, sql } from "drizzle-orm";
import { contactDecision, type LeadStatus } from "@/lib/autopilot/rules";
import { db } from "@/lib/db/queries";
import { autopilotLead, autopilotTouch } from "@/lib/db/schema";
import { classifyBackgroundTool } from "@/lib/policy/classify";

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

function emailsIn(input: unknown): string[] {
  const text = JSON.stringify(input ?? {});
  return [
    ...new Set((text.match(EMAIL) ?? []).map((item) => item.toLowerCase())),
  ];
}

export async function leadContactDecision(
  userId: string,
  email: string,
  now = new Date()
): Promise<{ allowed: boolean; reason: string } | null> {
  const [lead] = await db
    .select()
    .from(autopilotLead)
    .where(
      and(
        eq(autopilotLead.userId, userId),
        sql`lower(${autopilotLead.email}) = ${email.trim().toLowerCase()}`
      )
    )
    .limit(1);
  if (!lead) {
    return null;
  }
  const sent = await db
    .select({ sentAt: autopilotTouch.sentAt })
    .from(autopilotTouch)
    .where(
      and(eq(autopilotTouch.leadId, lead.id), eq(autopilotTouch.userId, userId))
    )
    .orderBy(desc(autopilotTouch.sentAt));
  return contactDecision({
    channelAddress: lead.email,
    lastSentAt: sent[0]?.sentAt ?? null,
    now,
    status: lead.status as LeadStatus,
    touches: sent.length,
  });
}

// Blocks an outbound send before it runs when the lead is over the touch limit
// or still inside the cooldown. Recording the send later is not enough.
export function gateAutopilotSends(tools: ToolSet, userId: string): ToolSet {
  const gated: ToolSet = {};
  for (const [name, definition] of Object.entries(tools)) {
    const original = definition as ToolSet[string] & {
      execute?: (input: unknown, options: unknown) => Promise<unknown>;
    };
    if (!original.execute) {
      gated[name] = definition;
      continue;
    }
    gated[name] = {
      ...original,
      execute: async (input: unknown, options: unknown) => {
        const action = classifyBackgroundTool(name, input);
        if (action === "send_outreach" || action === "send_followup") {
          const emails = emailsIn(input);
          const decisions = await Promise.all(
            emails.map((email) => leadContactDecision(userId, email))
          );
          const blocked = decisions.find(
            (decision) => decision && !decision.allowed
          );
          if (blocked) {
            return {
              error: blocked.reason,
              status: "blocked_by_contact_rules",
            };
          }
        }
        return original.execute?.(input, options);
      },
    } as ToolSet[string];
  }
  return gated;
}
