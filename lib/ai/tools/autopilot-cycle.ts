import { tool } from "ai";
import { z } from "zod";
import { statusForScore } from "@/lib/autopilot/rules";
import {
  addLeads,
  recordReply,
  recordTouch,
  setLeadScore,
  setLeadStatus,
} from "@/lib/autopilot/store";
import { notifyOwnerNow } from "@/lib/owner/notify";

// The tools a cycle of the lead loop uses to keep its own record: leads found, scored, their status,
// and messages sent. A send is refused by the store if the contact rules forbid it.

export function createAutopilotCycleTools(userId: string, autopilotId: string) {
  return {
    autopilotAddLeads: tool({
      description:
        "Add leads you found to the autopilot. A lead already held is skipped, so you can pass a whole search result. Give each lead the source you found it from.",
      execute: async ({ leads }) => addLeads(userId, autopilotId, leads),
      inputSchema: z.object({
        leads: z
          .array(
            z.object({
              company: z.string().max(200).nullish(),
              domain: z.string().max(200).nullish(),
              email: z.string().max(320).nullish(),
              name: z.string().min(1).max(200),
              source: z.string().min(1).max(80),
              title: z.string().max(200).nullish(),
            })
          )
          .min(1)
          .max(100),
      }),
    }),
    autopilotRecordReply: tool({
      description:
        "Record a reply a lead sent to a message the autopilot sent. Give the reply's text. The lead is marked replied and the owner is told at once, so they can take the conversation from there.",
      execute: async ({ leadId, text }) => {
        const result = await recordReply(userId, { leadId, text });
        if (!result.ok) {
          return { error: result.reason };
        }
        await notifyOwnerNow({
          text: `${result.name} replied to the autopilot's message.`,
          userId,
        });
        return { recorded: true, status: "replied" };
      },
      inputSchema: z.object({
        leadId: z.string().uuid(),
        text: z.string().min(1).max(4000),
      }),
    }),
    autopilotRecordSend: tool({
      description:
        "Record a message you have sent to a lead, after the send succeeded. Include the provider's reference if it returned one. The contact rules are checked; a refused record says why.",
      execute: async ({ body, channel, leadId, providerRef, subject }) => {
        const result = await recordTouch(userId, {
          body,
          channel,
          leadId,
          providerRef: providerRef ?? null,
          subject: subject ?? null,
        });
        return result.ok ? { recorded: true } : { error: result.reason };
      },
      inputSchema: z.object({
        body: z.string().min(1).max(4000),
        channel: z.string().min(1).max(40),
        leadId: z.string().uuid(),
        providerRef: z.string().max(200).nullish(),
        subject: z.string().max(300).nullish(),
      }),
    }),
    autopilotScoreLead: tool({
      description:
        "Record a lead's fit score, out of 100, and the reasons for it. A score of 60 or more qualifies the lead.",
      execute: async ({ leadId, reasons, score }) => {
        await setLeadScore(userId, leadId, score, reasons);
        return { leadId, score, status: statusForScore(score) };
      },
      inputSchema: z.object({
        leadId: z.string().uuid(),
        reasons: z.array(z.string().max(200)).max(10),
        score: z.number().int().min(0).max(100),
      }),
    }),
    autopilotSetLeadStatus: tool({
      description:
        "Set a lead's status when its reply says so: replied, not_interested, do_not_contact (if they asked to stop), bounced, or won.",
      execute: async ({ leadId, status }) => {
        await setLeadStatus(userId, leadId, status);
        return { leadId, status };
      },
      inputSchema: z.object({
        leadId: z.string().uuid(),
        status: z.enum([
          "replied",
          "not_interested",
          "do_not_contact",
          "bounced",
          "won",
        ]),
      }),
    }),
  };
}
