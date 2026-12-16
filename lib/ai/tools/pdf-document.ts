import "server-only";

import type { UIMessageStreamWriter } from "ai";
import { tool } from "ai";
import { z } from "zod";
import { renderDocumentHtml } from "@/lib/documents/html";
import {
  type DocumentModel,
  LIMITS,
  validateDocument,
} from "@/lib/documents/model";
import { renderPdfWithBrowser } from "@/lib/documents/render-browser";
import { type StoredAgentFile, storeAgentFile } from "@/lib/files/agent-files";
import type { ChatMessage } from "@/lib/types";

const text = z.string().min(1).max(LIMITS.textChars);
const align = z.enum(["left", "center", "right"]).optional();

// The blocks a document can contain. This mirrors the document model exactly, so anything the
// agent describes can be drawn.
const blockSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("heading"),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    text,
  }),
  z.object({ kind: z.literal("paragraph"), text }),
  z.object({
    items: z.array(text).min(1).max(100),
    kind: z.literal("bullets"),
  }),
  z.object({
    caption: z.string().max(200).optional(),
    columns: z
      .array(z.object({ align, label: z.string().min(1).max(80) }))
      .min(1)
      .max(LIMITS.columns),
    kind: z.literal("table"),
    rows: z.array(z.array(z.string().max(LIMITS.cellChars))).max(LIMITS.rows),
  }),
  z.object({
    chart: z.enum(["bar", "line", "donut"]),
    kind: z.literal("chart"),
    points: z
      .array(z.object({ label: z.string().max(80), value: z.number() }))
      .min(1)
      .max(LIMITS.points),
    title: z.string().min(1).max(160),
    unit: z.string().max(12).optional(),
  }),
  z.object({
    kind: z.literal("callout"),
    text,
    tone: z.enum(["info", "warning", "success"]),
  }),
  z.object({
    items: z
      .array(
        z.object({ label: z.string().max(80), value: z.string().max(400) })
      )
      .min(1)
      .max(40),
    kind: z.literal("keyValues"),
  }),
  z.object({
    items: z
      .array(
        z.object({
          label: z.string().max(80),
          strong: z.boolean().optional(),
          value: z.string().max(80),
        })
      )
      .min(1)
      .max(20),
    kind: z.literal("totals"),
  }),
  z.object({
    kind: z.literal("signature"),
    name: z.string().min(1).max(120),
    title: z.string().max(120).optional(),
  }),
  z.object({ kind: z.literal("pageBreak") }),
]);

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
      "Make a polished PDF document and send it to the person: a report, an invoice or a letter. Use it when the person asks for a document file to keep, print, email or share. Describe the document as blocks, in order: headings, paragraphs, bullet lists, tables (with column alignment), charts (bar, line or donut, drawn as vector graphics), callouts, key-value details (for example an invoice number and due date), totals, and a signature. Use kind 'report' for analysis, 'invoice' for billing (add keyValues for the details and totals for the amounts), and 'letter' for correspondence. accent is a hex colour such as #1e3a5f. Amounts and figures are text in the cells you write, so format them yourself. The PDF is attached to the reply, and the result includes its url.",
    execute: async (input) => {
      const doc: DocumentModel = {
        accent: input.accent,
        blocks: input.blocks,
        footer: input.footer,
        kind: input.kind,
        title: input.title,
      };
      const errors = validateDocument(doc);
      if (errors.length > 0) {
        throw new Error(`The document is not valid: ${errors.join(" ")}`);
      }
      const pdf = await renderPdfWithBrowser(renderDocumentHtml(doc));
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
      blocks: z.array(blockSchema).min(1).max(LIMITS.blocks),
      footer: z.string().max(200).optional(),
      kind: z.enum(["report", "invoice", "letter"]),
      title: z.string().min(1).max(LIMITS.titleChars),
    }),
  });
}
