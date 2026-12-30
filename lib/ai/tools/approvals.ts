import { tool } from "ai";
import { z } from "zod";
import { MISSION_ACTIONS } from "@/lib/missions/rules";
import {
  createApproval,
  getApproval,
  listPendingApprovals,
} from "@/lib/missions/store";
import { classifyBackgroundTool } from "@/lib/policy/classify";

// Approvals the agent can see and ask for. It cannot decide one: the owner decides
// in the workbook or the missions page. Pass missionId when the request is made
// inside a mission, so the run can wait for the decision and feed it back.
export function createApprovalTools(userId: string, missionId?: string | null) {
  return {
    approvalList: tool({
      description:
        "List the approvals waiting for the owner's decision, newest first.",
      execute: async () => {
        const pending = await listPendingApprovals(userId);
        return {
          approvals: pending.slice(0, 20).map((approval) => ({
            action: approval.action,
            createdAt: approval.createdAt.toISOString(),
            id: approval.id,
            summary: approval.summary,
          })),
        };
      },
      inputSchema: z.object({}),
    }),
    approvalRequest: tool({
      description:
        "Ask the owner to approve an action before you do it. Pick the action that matches the work: pay for money, delete for removal, send_outreach or send_followup for a message, place_call, join_meeting, commit_terms only for a binding commercial commitment. Outbound sends follow the owner's approval mode. Pass toolName when a specific tool will run, so the label matches that tool. Describe exactly what you want to do and why. Do the action only after it is approved.",
      execute: async ({ action, payload, reason, summary, toolName }) => {
        const labeled = toolName
          ? classifyBackgroundTool(toolName, payload ?? {})
          : action;
        const approval = await createApproval({
          action: labeled,
          missionId: missionId ?? null,
          payload: toolName ? { input: payload ?? {}, toolName } : undefined,
          reason,
          summary: summary.slice(0, 2000),
          userId,
        });
        return { approvalId: approval.id, status: "pending" };
      },
      inputSchema: z.object({
        action: z.enum(MISSION_ACTIONS),
        payload: z.record(z.string(), z.unknown()).optional(),
        reason: z
          .string()
          .min(10)
          .max(500)
          .describe(
            "Why the owner should approve this, in one or two sentences."
          ),
        summary: z.string().min(10).max(2000),
        toolName: z.string().min(1).max(120).optional(),
      }),
    }),
    approvalStatus: tool({
      description:
        "Check whether an approval was approved, rejected, or is still pending.",
      execute: async ({ id }) => {
        const approval = await getApproval(id);
        if (!approval || approval.userId !== userId) {
          return { error: "No approval has that id." };
        }
        return {
          decidedAt: approval.decidedAt?.toISOString() ?? null,
          decisionNote: approval.decisionNote ?? null,
          status: approval.status,
        };
      },
      inputSchema: z.object({ id: z.string().uuid() }),
    }),
  };
}
