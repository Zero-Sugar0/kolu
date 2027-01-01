import "server-only";

import type { UIMessageStreamWriter } from "ai";
import { tool } from "ai";
import {
  deliverDocument,
  fileNameFor,
  prepareDocument,
  storeLogoPreview,
} from "@/lib/ai/tools/document-steps";
import { renderXlsx } from "@/lib/documents/excel";
import { pdfDocumentInput } from "@/lib/documents/tool-input";
import { renderDocx } from "@/lib/documents/word";
import type { StoredAgentFile } from "@/lib/files/agent-files";
import { storedFileResult } from "@/lib/files/file-result";
import type { ChatMessage } from "@/lib/types";

const DESCRIPTION_SHARED =
  "To attach the file in a connected app, pass the returned handle in that tool's attachment field; the system uploads it. The document is a list of blocks, drawn in order, and takes the same blocks as the PDF tool: heading (level and text); paragraph (text); bullets (items); table (columns, rows and an optional caption, or a source file in the sandbox with optional from and to); chart (chart, points, title and optional unit); callout (text and tone); keyValues (items); totals (items); signature (name and title); image (src, a PNG, JPEG or SVG address or data URL, and alt); pageBreak. Put the footer in the footer field. The logo is the company's own: give it as logo, a PNG, JPEG or SVG; leave it out when there is none, and never use a logo that is not the company's. Write amounts as text, formatted as you want them shown. Only tell the person a file exists when the tool returns a url; if it returns an error, correct the blocks it names and call the tool again.";

export function createWordDocumentTool({
  dataStream,
  onFile,
  userId,
}: {
  dataStream?: UIMessageStreamWriter<ChatMessage>;
  onFile?: (file: StoredAgentFile) => void;
  userId: string;
}) {
  return tool({
    description: `Make a Word document (.docx) and send it to the person, for a document they will edit, sign or send on. ${DESCRIPTION_SHARED} Charts are written as their data in a table, and the cover and contents options are not used in Word files.`,
    execute: async (input) => {
      const doc = await prepareDocument(input, userId);
      const bytes = await renderDocx(doc);
      const logoUrl = await storeLogoPreview(
        doc,
        userId,
        fileNameFor(input.title, "")
      );
      const file = await deliverDocument({
        bytes,
        dataStream,
        logoUrl,
        mediaType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        name: fileNameFor(input.title, ".docx"),
        onFile,
        userId,
      });
      return storedFileResult(file);
    },
    inputSchema: pdfDocumentInput,
  });
}

export function createSpreadsheetTool({
  dataStream,
  onFile,
  userId,
}: {
  dataStream?: UIMessageStreamWriter<ChatMessage>;
  onFile?: (file: StoredAgentFile) => void;
  userId: string;
}) {
  return tool({
    description: `Make an Excel spreadsheet (.xlsx) and send it to the person, for numbers they will sort, sum or chart. ${DESCRIPTION_SHARED} Each table becomes a sheet named from the heading above it, with numbers kept as numbers (percentages as percentages). Key values, totals and the text go on a Summary sheet, and each chart's data goes on its own sheet. Use the table and the totals blocks for the figures; there are no formulas or drawn charts in the spreadsheet.`,
    execute: async (input) => {
      const doc = await prepareDocument(input, userId);
      const bytes = await renderXlsx(doc);
      const logoUrl = await storeLogoPreview(
        doc,
        userId,
        fileNameFor(input.title, "")
      );
      const file = await deliverDocument({
        bytes,
        dataStream,
        logoUrl,
        mediaType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        name: fileNameFor(input.title, ".xlsx"),
        onFile,
        userId,
      });
      return storedFileResult(file);
    },
    inputSchema: pdfDocumentInput,
  });
}
