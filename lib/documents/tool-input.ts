import { z } from "zod";
import { LIMITS } from "@/lib/documents/model";

// What the PDF, Word and spreadsheet tools accept. Blocks are checked by the
// block reader. Markdown is the reliable path; blocks remain available.

export const pdfDocumentInput = z
  .object({
    accent: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour such as #1e3a5f."),
    blocks: z.union([z.array(z.unknown()), z.string()]).optional(),
    companyAddress: z.string().max(200).optional(),
    companyContact: z.string().max(200).optional(),
    companyName: z.string().max(120).optional(),
    contents: z.boolean().optional(),
    cover: z.boolean().optional(),
    footer: z.string().max(200).optional(),
    header: z.string().max(200).optional(),
    kind: z.enum([
      "report",
      "invoice",
      "letter",
      "quote",
      "proposal",
      "receipt",
      "contract",
      "minutes",
    ]),
    logo: z.string().max(4000).optional(),
    markdown: z.string().max(80_000).optional(),
    subtitle: z.string().max(200).optional(),
    title: z.string().min(1).max(LIMITS.titleChars),
  })
  .refine((value) => Boolean(value.markdown?.trim() || value.blocks), {
    message: "Give markdown or blocks.",
  });
