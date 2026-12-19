import "server-only";

import type { UIMessageStreamWriter } from "ai";
import { tool } from "ai";
import { z } from "zod";
import { parseAgentBlocks } from "@/lib/documents/block-schema";
import {
  type DocumentModel,
  LIMITS,
  validateDocument,
} from "@/lib/documents/model";
import { renderDocumentPdf } from "@/lib/documents/pdf-engine";
import { type StoredAgentFile, storeAgentFile } from "@/lib/files/agent-files";
import type { ChatMessage } from "@/lib/types";

function fileNameFor(title: string) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "document"}.pdf`;
}

// Builds a PDF from the agent's description, stores it, and attaches it to the reply. The file
// is validated first, so a bad description gets a clear message back rather than a broken PDF.
export function createPdfDocumentTool({
  dataStream,
  onFile,
  userId,
}: {
  dataStream?: UIMessageStreamWriter<ChatMessage>;
  onFile?: (file: StoredAgentFile) => void;
  userId: string;
}) {
  return tool({
    description:
      "Make a polished PDF document and send it to the person: a report, an invoice or a letter. Use it when the person asks for a document file to keep, print, email or share. The document is a list of blocks, drawn in order. Each block has a kind and these fields: heading (level 1, 2 or 3, and text); paragraph (text); bullets (items, a list of text); table (columns, each {label, align?} where align is left, center or right, rows, a list of rows with one cell per column, and an optional caption); chart (chart: bar, line or donut; points, each {label, value}; title; optional unit); callout (text and tone: info, warning or success); keyValues (items, each {label, value}); totals (items, each {label, value, strong?}); signature (name and an optional title); image (src, an https address or a PNG or JPEG data URL, alt text, and width: half or full); pageBreak. Document options: title; subtitle; accent (hex, such as #1e3a5f); logo (an https address of a PNG or JPEG, shown on the cover and at the top of letters and invoices); footer (text on each page); cover (true for a title page, reports only); contents (true for a contents page with linked section numbers, reports only). Put the footer in the footer field, not as a block. Use kind 'report' for analysis, 'invoice' for billing and 'letter' for correspondence. Write amounts and figures as text, formatted as you want them shown. Long reports are fine: split long tables into several table blocks of up to 500 rows. The PDF is attached to the reply, and the result includes its url.",
    execute: async (input) => {
      const parsed = parseAgentBlocks(input.blocks, input.footer);
      if (parsed.errors.length > 0) {
        throw new Error(
          `Fix these blocks and try again: ${parsed.errors.join(" ")}`
        );
      }
      const doc: DocumentModel = {
        accent: input.accent,
        blocks: parsed.blocks,
        contents: input.contents,
        cover: input.cover,
        footer: parsed.footer,
        kind: input.kind,
        logo: input.logo,
        subtitle: input.subtitle,
        title: input.title,
      };
      const errors = validateDocument(doc);
      if (errors.length > 0) {
        throw new Error(`The document is not valid: ${errors.join(" ")}`);
      }
      const pdf = Buffer.from(await renderDocumentPdf(doc));
      const file = await storeAgentFile({
        content: pdf.toString("base64"),
        encoding: "base64",
        mediaType: "application/pdf",
        name: fileNameFor(input.title),
        userId,
      });
      dataStream?.write({
        mediaType: file.mediaType,
        type: "file",
        url: file.url,
      });
      onFile?.(file);
      return { name: file.name, ok: true, size: file.size, url: file.url };
    },
    inputSchema: z.object({
      accent: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour such as #1e3a5f."),
      blocks: z
        .array(z.record(z.string(), z.unknown()))
        .min(1)
        .max(LIMITS.blocks),
      contents: z.boolean().optional(),
      cover: z.boolean().optional(),
      footer: z.string().max(200).optional(),
      kind: z.enum(["report", "invoice", "letter"]),
      logo: z.string().max(4000).optional(),
      subtitle: z.string().max(200).optional(),
      title: z.string().min(1).max(LIMITS.titleChars),
    }),
  });
}
