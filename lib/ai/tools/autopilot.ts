import { tool } from "ai";
import { z } from "zod";
import { AUTOPILOT_KINDS } from "@/lib/autopilot/kinds";
import { normalizeSources } from "@/lib/autopilot/sources";
import { createAutopilot, loadAutopilotStatuses } from "@/lib/autopilot/store";

// Autopilot tools: the agent sets a goal for a business, and reports on the goals it is working toward.
// Both return the same status shape, which the chat draws as a card.

const profileSchema = z.object({
  industries: z.array(z.string().max(80)).max(10).optional(),
  locations: z.array(z.string().max(80)).max(10).optional(),
  seniorities: z.array(z.string().max(40)).max(8).optional(),
  sizeMax: z.number().int().min(1).max(1_000_000).optional(),
  sizeMin: z.number().int().min(1).max(1_000_000).optional(),
  sources: z
    .array(z.string().max(40))
    .max(10)
    .optional()
    .describe(
      "Sources the goal may use: enrichment, company, people, seo, signals."
    ),
  titles: z.array(z.string().max(80)).max(15).optional(),
});

export function createAutopilotTools(userId: string) {
  return {
    autopilotCreate: tool({
      description:
        "Set a goal for the business that the agent works toward on its own: for example, find 15 qualified leads by the end of the month, then reach out and follow up. Use it when the owner asks the agent to take a goal end to end. It returns the new autopilot's status.",
      execute: async (input) => {
        const id = await createAutopilot(userId, {
          budgetCents: Math.round((input.budgetDollars ?? 5) * 100),
          channels: input.channels ?? [],
          deadline: input.deadline
            ? new Date(`${input.deadline}T23:59:59Z`)
            : null,
          goal: input.goal,
          kind: input.kind ?? "leads",
          name: input.name,
          profile: {
            ...(input.profile ?? {}),
            sources: normalizeSources(input.profile?.sources),
          },
          target: input.target,
        });
        return { autopilots: await loadAutopilotStatuses(userId, id) };
      },
      inputSchema: z.object({
        budgetDollars: z
          .number()
          .positive()
          .max(10_000)
          .optional()
          .describe(
            "Spending limit for this autopilot, in dollars. Defaults to 5."
          ),
        channels: z
          .array(z.string().max(40))
          .max(6)
          .optional()
          .describe("Channels the business allows, such as email."),
        deadline: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("YYYY-MM-DD."),
        goal: z.string().min(1).max(1000),
        kind: z
          .enum(AUTOPILOT_KINDS)
          .optional()
          .describe("leads (default), competitor, seo or hiring."),
        name: z.string().min(1).max(120),
        profile: profileSchema
          .optional()
          .describe(
            "Who the leads should be: titles, seniorities, industries, locations and company size."
          ),
        target: z.number().int().min(1).max(500),
      }),
    }),
    autopilotStatus: tool({
      description:
        "Show the owner the status of their autopilots: what has been found, contacted and replied to, what is waiting, and the next checks due. Use it when the owner asks what the agent is doing or how a goal is going.",
      execute: async ({ id }) => ({
        autopilots: await loadAutopilotStatuses(userId, id),
      }),
      inputSchema: z.object({
        id: z
          .string()
          .uuid()
          .optional()
          .describe("One autopilot. Leave out to show all."),
      }),
    }),
  };
}
