import "server-only";

import type { UIMessageStreamWriter } from "ai";
import { tool } from "ai";
import {
  deliverDocument,
  fileNameFor,
  prepareDocument,
  storeLogoPreview,
} from "@/lib/ai/tools/document-steps";
import { renderDocumentPdf } from "@/lib/documents/pdf-engine";
import { pdfDocumentInput } from "@/lib/documents/tool-input";
import type { StoredAgentFile } from "@/lib/files/agent-files";
import type { ChatMessage } from "@/lib/types";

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
      'Make a polished PDF document and send it to the person: a report, an invoice or a letter. Use it when the person asks for a document file to keep, print, email or share. Only tell the person a PDF exists when this tool returns a url; if it returns an error, correct the named block and call the tool again. Build the document in one call from these parts. Top-level fields: title (shown once, as the heading; do not repeat it as a block), kind (\'report\', \'invoice\' or \'letter\'), accent (a hex colour such as #1e3a5f), logo (the company\'s own logo, as an https address or a PNG, JPEG or SVG data URL; leave it out when the company has none, and never use a logo that is not theirs; it is placed at the top of the document, not as a block), footer (text at the bottom of each page), subtitle, cover and contents (reports only). Blocks, in order: heading {level 1-3, text}; paragraph {text}; bullets {items}; table {columns: [{label, align?: left|center|right}], rows: [[cell, ...]], caption?}; totals {items: [{label, value, strong?}]} for subtotal, tax and total; callout {text, tone: info|warning|success}; keyValues {items: [{label, value}]} for invoice number, dates and client; signature {name, title?}; image {src, alt, width?: half|full} for a picture inside the document (alt may be empty); pageBreak. Amounts are text, formatted as shown. Right-align amount columns. For long tables, write the rows to a CSV file in the sandbox and give the table a source of {sandboxId, sandboxPath, from?, to?} instead of rows. Example invoice: title \'Invoice INV-1042\', kind \'invoice\', accent \'#3f6b2f\', logo \'https://example.com/logo.svg\', blocks: keyValues [Invoice INV-1042, Issued 16 December 2026, Due 15 January 2027, Bill to Acme Ltd]; table columns [Description, Amount right-aligned] rows [[Design sprint, 2,400.00], [Build, 3,400.00]]; totals [Subtotal 5,800.00, Tax 10% 580.00, Total due 6,380.00 strong]; callout \'Payment by bank transfer within 30 days.\' tone info. Each block is an object, for example {"kind":"heading","text":"Summary"}, {"kind":"paragraph","text":"Plain sentences."} or {"kind":"bullets","items":["One","Two"]}.',
    execute: async (input) => {
      const doc = await prepareDocument(input, userId);
      const pdf = Buffer.from(await renderDocumentPdf(doc));
      const logoUrl = await storeLogoPreview(
        doc,
        userId,
        fileNameFor(input.title, "")
      );
      const file = await deliverDocument({
        bytes: pdf,
        dataStream,
        logoUrl,
        mediaType: "application/pdf",
        name: fileNameFor(input.title, ".pdf"),
        onFile,
        userId,
      });
      return { name: file.name, ok: true, size: file.size, url: file.url };
    },
    inputSchema: pdfDocumentInput,
  });
}
