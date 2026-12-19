import { z } from "zod";
import { LIMITS } from "@/lib/documents/model";

// What the PDF tool accepts. The blocks are checked by the block reader, not here, so any shape
// the agent sends reaches the reader, which either reads it or names the problem. Pure, so the
// shapes the agent really sends are tested against it.

export const pdfDocumentInput = z.object({
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour such as #1e3a5f."),
  blocks: z.union([z.array(z.unknown()), z.string()]),
  contents: z.boolean().optional(),
  cover: z.boolean().optional(),
  footer: z.string().max(200).optional(),
  kind: z.enum(["report", "invoice", "letter"]),
  logo: z.string().max(4000).optional(),
  subtitle: z.string().max(200).optional(),
  title: z.string().min(1).max(LIMITS.titleChars),
});
