import { tool, type UIMessageStreamWriter } from "ai";
import type { Session } from "next-auth";
import { z } from "zod";
import { getDocumentById, updateDocumentContent } from "@/lib/db/queries";
import { parseCsv, setCell, writeCsv } from "@/lib/sheet/csv";
import type { ChatMessage } from "@/lib/types";

type SheetCellsProps = {
  session: Session;
  dataStream: UIMessageStreamWriter<ChatMessage>;
};

// Changes individual cells of a sheet by address. Only the named cells change; every other cell is
// kept exactly as it was. For a full rewrite, updateDocument is used instead.
export const sheetSetCells = ({ session, dataStream }: SheetCellsProps) =>
  tool({
    description:
      "Change specific cells of an existing sheet by their address, such as B3, leaving every other cell as it is. Use this for a few cells, for example correcting a value or adding a total. Use updateDocument only when the whole sheet is being rewritten.",
    execute: async ({ edits, id }) => {
      const document = await getDocumentById({ id });
      if (!document) {
        return { error: "Document not found" };
      }
      if (document.userId !== session.user?.id) {
        return { error: "Forbidden" };
      }
      if (document.kind !== "sheet") {
        return { error: "This document is not a sheet" };
      }
      let rows = parseCsv(document.content ?? "");
      try {
        for (const edit of edits) {
          rows = setCell(rows, edit.cell, edit.value);
        }
      } catch (error) {
        return {
          error:
            error instanceof Error ? error.message : "A cell could not be set",
        };
      }
      const content = writeCsv(rows);
      await updateDocumentContent({ content, id });
      dataStream.write({
        data: content,
        transient: true,
        type: "data-sheetDelta",
      });
      return { cells: edits.map((edit) => edit.cell), updated: edits.length };
    },
    inputSchema: z.object({
      edits: z
        .array(
          z.object({
            cell: z
              .string()
              .max(10)
              .describe("The cell address, such as A1 or B3."),
            value: z.string().max(2000).describe("The new value, as text."),
          })
        )
        .min(1)
        .max(200),
      id: z.string().describe("The id of the sheet to change."),
    }),
  });
