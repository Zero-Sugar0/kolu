import { tool } from "ai";
import { type PageData, pageInputSchema } from "@/lib/page/schema";

// Shows the owner a page the agent composes in the chat: prose, tables, bar and pie
// charts, callouts, stats and buttons, in whatever order fits what it needs to say.
// Use showDashboard for the owner's own business numbers. Use showPage for anything
// the agent wants to explain, compare or present.
export function createPageTools() {
  return {
    showPage: tool({
      description:
        "Show the owner a page you compose in the chat, in the order that fits what you need to say. Sections can be text (markdown-style **bold** is allowed), a callout to highlight one thing, a row of stats, a table, a bar chart, a pie chart, or buttons. A button either opens an https link or sends a message back to you (use `prompt` for that, so the owner can ask for the next step with one tap). Use this for research, comparisons, competitor summaries, lead lists and explanations. For the owner's own business numbers (calls, messages, missions, tasks, approvals) use showDashboard instead. To change a page you already showed, call showPage again with the same `id`; the new page replaces the old one in place. Pass an `id` only when you may need to update the page.",
      execute: async (input): Promise<PageData> => {
        const parsed = pageInputSchema.parse(input);
        return {
          ...parsed,
          id: parsed.id ?? crypto.randomUUID().slice(0, 8),
        };
      },
      inputSchema: pageInputSchema,
    }),
  };
}
