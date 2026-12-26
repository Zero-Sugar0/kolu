import { tool } from "ai";
import { z } from "zod";
import { normalizePage } from "@/lib/page/normalize";

// Shows the owner a page the agent composes in the chat: prose, tables, bar and pie
// charts, callouts, stats and buttons, in whatever order fits what it needs to say.
// Use showDashboard for the owner's own business numbers. Use showPage for anything
// the agent wants to explain, compare or present.
export function createPageTools() {
  return {
    showPage: tool({
      description:
        "Show the owner a page you compose in the chat. `sections` is a JSON array; each item has a `kind`: text (`heading`, `body`; **bold** is allowed), stats (`items`: label, value), table (`title`, `columns`, `rows`), bar (`title`, `bars`: label, value), pie (`title`, `slices`: label, value), callout (`title`, `text`), or buttons (`actions`). Use bar and pie, never a chart kind. A button has either `href` (an https link) or `prompt` (a message sent back to you when the owner taps it), not both. Pass `id` to replace a page you already showed; pass an `id` only when you may update the page. Use this for research, comparisons, lead lists and explanations. For a questionnaire the owner should fill in, call askQuestionnaire instead. For the owner's own business numbers use showDashboard.",
      execute: async (input) => {
        const { notes, page } = normalizePage(input);
        return { ...page, notes };
      },
      inputSchema: z.object({
        id: z
          .string()
          .max(40)
          .optional()
          .describe("Same id again replaces that page in place."),
        intro: z.string().max(800).optional(),
        sections: z
          .union([z.array(z.record(z.string(), z.unknown())), z.string()])
          .describe("A JSON array of section objects, as described above."),
        title: z.string().max(120),
      }),
    }),
  };
}
