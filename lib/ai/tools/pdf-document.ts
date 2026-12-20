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
      "Make a polished PDF document and send it to the person: a report, an invoice or a letter. Use it when the person asks for a document file to keep, print, email or share. The document is a list of blocks, drawn in order. Each block has a kind and these fields: heading (level 1, 2 or 3, and text); paragraph (text); bullets (items, a list of text); table (columns, each {label, align?} where align is left, center or right, rows, a list of rows with one cell per column, and an optional caption); chart (chart: bar, line or donut; points, each {label, value}; title; optional unit); callout (text and tone: info, warning or success); keyValues (items, each {label, value}); totals (items, each {label, value, strong?}); signature (name and an optional title); image (src, an https address or a PNG, JPEG or SVG data URL, alt text, and width: half or full); pageBreak. Document options: title; subtitle; accent (hex, such as #1e3a5f); logo (the company's own logo, as an https address or a PNG, JPEG or SVG data URL; leave it out when the company has no logo, and never use a logo that is not theirs); footer (text on each page); cover (true for a title page, reports only); contents (true for a contents page with linked section numbers, reports only). Put the footer in the footer field, not as a block. Use kind 'report' for analysis, 'invoice' for billing and 'letter' for correspondence. Write amounts and figures as text, formatted as you want them shown. For long tables, write the rows to a CSV file in your sandbox (a header row first, then one row per record, one cell per column, in the same order as the columns), then give the table a source of {sandboxId, sandboxPath} and leave out its rows. To use only some rows of the file, add from and to: the first and last data row to use, counted from 1 after the header. For example, the table for records 501 to 1000 in a file with one record per row uses from 501 and to 1000. A source file can hold thousands of rows, so they never have to be written out in your reply. Inline rows are limited to 500 per table. The PDF is attached to the reply, and the result includes its url. Only tell the person a PDF exists when this tool returns a url. If it returns an error, correct the blocks it names and call the tool again; never describe a PDF as made when the call failed.",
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
