// A page the agent composes in the chat: prose, tables, charts, callouts, stats and
// buttons, in any order. Pure, so the server tool and the browser share one contract.
import { z } from "zod";
import { DASHBOARD_TONES } from "@/lib/dashboard/types";

const tone = z.enum(DASHBOARD_TONES).optional().catch(undefined);
const text = z.string().max(160);
const amount = z.number().min(0).max(1_000_000_000);
const https = (value: string) => /^https:\/\/\S+$/i.test(value);

// A button opens an https link, or sends a message back to Yed. Never both, never neither.
export const pageActionSchema = z
  .object({
    href: z
      .string()
      .max(300)
      .refine(https, "Links must start with https://")
      .optional(),
    label: z.string().min(1).max(60),
    prompt: z.string().min(1).max(600).optional(),
    style: z.enum(["primary", "outline"]).optional().catch(undefined),
  })
  .refine(
    (action) => Boolean(action.href) !== Boolean(action.prompt),
    "Give each button either an https link or a prompt, not both."
  );

export const pageSectionSchema = z.discriminatedUnion("kind", [
  z.object({
    body: z.string().min(1).max(3000),
    heading: text.optional(),
    kind: z.literal("text"),
  }),
  z.object({
    kind: z.literal("callout"),
    text: z.string().max(600),
    title: text,
    tone,
  }),
  z.object({
    items: z
      .array(
        z.object({
          hint: z.string().max(160).optional(),
          label: text,
          tone,
          value: z.string().max(40),
        })
      )
      .min(1)
      .max(6),
    kind: z.literal("stats"),
  }),
  z.object({
    columns: z.array(z.string().max(60)).min(1).max(8),
    kind: z.literal("table"),
    rows: z.array(z.array(z.string().max(200)).max(8)).max(50),
    title: text,
    tone,
  }),
  z.object({
    bars: z
      .array(z.object({ label: text, value: amount }))
      .min(1)
      .max(12),
    kind: z.literal("bar"),
    title: text,
    tone,
    unit: z.string().max(12).optional(),
  }),
  z.object({
    kind: z.literal("pie"),
    slices: z
      .array(z.object({ label: text, tone, value: amount }))
      .min(1)
      .max(12),
    title: text,
    tone,
  }),
  z.object({
    actions: z.array(pageActionSchema).min(1).max(6),
    kind: z.literal("buttons"),
    title: text.optional(),
  }),
]);

export const pageInputSchema = z.object({
  // Pass the same id again to replace this page in place rather than adding a new one.
  id: z
    .string()
    .regex(/^[a-z0-9-]{1,40}$/, "Use lowercase letters, digits and hyphens.")
    .optional(),
  intro: z.string().max(800).optional(),
  sections: z.array(pageSectionSchema).min(1).max(12),
  title: z.string().min(1).max(120),
});

export type PageAction = z.infer<typeof pageActionSchema>;
export type PageSection = z.infer<typeof pageSectionSchema>;
export type PageInput = z.infer<typeof pageInputSchema>;
export type PageData = PageInput & { id: string; notes?: string[] };
