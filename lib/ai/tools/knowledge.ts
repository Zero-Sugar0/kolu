import { tool } from "ai";
import { z } from "zod";
import { validateKnowledge } from "@/lib/knowledge/rules";
import { getKnowledge, searchKnowledge } from "@/lib/knowledge/store";
import { createApproval } from "@/lib/missions/store";

// The business knowledge base. The agent reads it freely. It cannot change it:
// a change is proposed as an approval request, and the owner decides.
export function createKnowledgeTools(userId: string) {
  return {
    knowledgeProposeEntry: tool({
      description:
        "Propose adding or changing a knowledge base entry. The owner must approve it before it takes effect. Give the reason, so the owner can decide.",
      execute: async ({ content, entryId, reason, tags, title }) => {
        let entry: ReturnType<typeof validateKnowledge>;
        try {
          entry = validateKnowledge({ content, tags, title });
        } catch (error) {
          return {
            error: error instanceof Error ? error.message : "Invalid entry.",
          };
        }
        if (entryId && !(await getKnowledge(userId, entryId))) {
          return { error: "No knowledge entry has that id to change." };
        }
        const approval = await createApproval({
          action: "knowledge_update",
          missionId: null,
          payload: { ...entry, entryId: entryId ?? null },
          reason,
          summary:
            `${entryId ? "Change" : "Add"} knowledge entry "${entry.title}": ${reason}`.slice(
              0,
              2000
            ),
          userId,
        });
        return { approvalId: approval.id, status: "pending" };
      },
      inputSchema: z.object({
        content: z.string().min(1).max(8000),
        entryId: z.string().uuid().optional(),
        reason: z.string().min(3).max(500),
        tags: z.array(z.string().max(40)).max(10).optional(),
        title: z.string().min(1).max(160),
      }),
    }),
    knowledgeRead: tool({
      description: "Read one knowledge base entry in full by its id.",
      execute: async ({ id }) => {
        const entry = await getKnowledge(userId, id);
        return entry
          ? {
              content: entry.content,
              id: entry.id,
              tags: entry.tags,
              title: entry.title,
            }
          : { error: "No knowledge entry has that id." };
      },
      inputSchema: z.object({ id: z.string().uuid() }),
    }),
    knowledgeSearch: tool({
      description:
        "Search the business's knowledge base (policies, prices, hours, FAQ answers) before answering a question about the business. Returns the best matches.",
      execute: async ({ query }) => {
        const entries = await searchKnowledge(userId, query);
        return {
          matches: entries.map((entry) => ({
            content: entry.content.slice(0, 1200),
            id: entry.id,
            title: entry.title,
          })),
        };
      },
      inputSchema: z.object({ query: z.string().min(2).max(300) }),
    }),
  };
}
