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
import { storedFileResult } from "@/lib/files/file-result";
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
      "Make a polished PDF and send it to the person. Prefer markdown: title, kind, accent, and markdown with headings, paragraphs, lists, tables and quotes. Example: {title:'Invoice INV-1042', kind:'invoice', accent:'#3f6b2f', markdown:'## Bill to Acme Ltd\\n\\n| Description | Amount |\\n| --- | ---: |\\n| Design sprint | 2,400.00 |\\n\\n**Total due 2,400.00**'}. blocks is the structured alternative: heading, paragraph, bullets, table, chart, callout, keyValues, totals, signature, image, pageBreak, code, divider. kind may be report, invoice, letter, quote, proposal, receipt, contract or minutes. Optional: logo, footer, header, companyName, companyAddress, companyContact, subtitle, cover, contents. To attach the file, pass the returned handle. Only say a PDF exists when this tool returns a url.",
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
      return storedFileResult(file);
    },
    inputSchema: pdfDocumentInput,
  });
}
