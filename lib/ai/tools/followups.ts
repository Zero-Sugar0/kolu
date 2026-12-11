import "server-only";

import { tool } from "ai";
import { z } from "zod";
import { followupToolResult } from "@/lib/followups/agent-view";
import { loadFollowupsTab } from "@/lib/followups/query";

// Read-only. Lets the agent check what the follow-ups after meetings and calls are
// doing, using the same owner-scoped data as the Follow-ups tab.
export function createFollowupTools(userId: string) {
  return {
    followupList: tool({
      description:
        "List the follow-ups created after meetings and calls, newest first, one page at a time (10 per page). Each shows its status (Waiting, Working on it, Done, Needs your check, Failed) and how many actions are done. Pass a key to see one follow-up in full: what was agreed, each action and its state, and any note that the owner must check something. Read only: this changes nothing.",
      execute: async (input) => {
        const data = await loadFollowupsTab({
          page: input.page ?? 1,
          selectedKey: input.key ?? null,
          userId,
        });
        return followupToolResult(data);
      },
      inputSchema: z.object({
        key: z
          .string()
          .regex(/^(meeting|call):[A-Za-z0-9_-]{1,80}$/)
          .optional(),
        page: z.number().int().min(1).max(100).optional(),
      }),
    }),
  };
}
