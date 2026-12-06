import { tool } from "ai";
import { z } from "zod";
import {
  createApproval,
  getApproval,
  listPendingApprovals,
} from "@/lib/missions/store";

// Approvals the agent can see and ask for. It cannot decide one: the owner decides
// in the workbook or the missions page.
export function createApprovalTools(userId: string) {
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
        "Ask the owner to approve something before you do it. Use it for an action you are not allowed to take on your own. Describe exactly what you want to do and why. Do the action only after it is approved.",
      execute: async ({ action, summary }) => {
        const approval = await createApproval({
          action,
          missionId: null,
          summary: summary.slice(0, 2000),
          userId,
        });
        return { approvalId: approval.id, status: "pending" };
      },
      inputSchema: z.object({
        action: z.enum([
          "commit_terms",
          "send_outreach",
          "book_meeting",
          "pay",
          "delete",
        ]),
        summary: z.string().min(10).max(2000),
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
