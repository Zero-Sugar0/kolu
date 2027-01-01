import { tool } from "ai";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { searchMemoryFiles } from "@/lib/business/memory-files";
import { queryTerms, scoreText } from "@/lib/business/recall";
import { listMemory } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { document as documentTable } from "@/lib/db/schema";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

const MAX_RECALL = 8;
const MAX_LIST = 50;

// One place to look for a saved fact: the business memory entries (short facts)
// and the memory files (longer notes). Each hit says where it came from.
export function createLibraryTools(userId: string) {
  return {
    listDocuments: tool({
      description:
        "List the documents, sheets and reports the owner has made here, newest first, with their ids. Optionally filter by kind or by words in the title. Use the id with updateDocument, editDocument or sheetSetCells to change one.",
      execute: async ({ kind, limit, query }) => {
        try {
          const terms = query ? queryTerms(query) : [];
          const rows = await db
            .select({
              createdAt: documentTable.createdAt,
              id: documentTable.id,
              kind: documentTable.kind,
              title: documentTable.title,
            })
            .from(documentTable)
            .where(
              and(
                eq(documentTable.userId, userId),
                kind ? eq(documentTable.kind, kind) : undefined
              )
            )
            .orderBy(desc(documentTable.createdAt))
            .limit(500);
          // A document has one row per version. The first row seen is the newest.
          const seen = new Set<string>();
          const documents: Array<{
            id: string;
            kind: string;
            title: string;
            updatedAt: string;
          }> = [];
          for (const row of rows) {
            if (seen.has(row.id)) {
              continue;
            }
            seen.add(row.id);
            if (terms.length > 0 && scoreText(row.title, terms) === 0) {
              continue;
            }
            documents.push({
              id: row.id,
              kind: row.kind,
              title: row.title,
              updatedAt: row.createdAt.toISOString(),
            });
            if (documents.length >= (limit ?? 20)) {
              break;
            }
          }
          return { documents };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        kind: z.enum(["text", "code", "image", "sheet", "report"]).optional(),
        limit: z.number().int().min(1).max(MAX_LIST).optional(),
        query: z.string().trim().min(2).max(200).optional(),
      }),
    }),

    recallMemory: tool({
      description:
        "Search everything saved about the business in one go: the saved facts and the memory files. Each hit says whether it came from a fact or a file. Use it before answering a question about the owner's business, instead of guessing which store holds the answer.",
      execute: async ({ query }) => {
        const terms = queryTerms(query);
        if (terms.length === 0) {
          return { error: "Use at least one word of two or more letters." };
        }
        try {
          const facts = (await listMemory({ userId }))
            .map((entry) => ({
              entry,
              score: scoreText(`${entry.key} ${entry.content}`, terms),
            }))
            .filter((hit) => hit.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, MAX_RECALL)
            .map(({ entry }) => ({
              content: entry.content,
              key: entry.key,
              kind: entry.kind,
              source: "fact" as const,
            }));
          const files = (await searchMemoryFiles(userId, query))
            .slice(0, MAX_RECALL)
            .map((file) => ({ ...file, source: "file" as const }));
          return { facts, files };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ query: z.string().min(2).max(200) }),
    }),
  };
}
