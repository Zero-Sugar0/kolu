import { tool } from "ai";
import { z } from "zod";
import {
  deleteMemoryFile,
  getMemoryFile,
  listMemoryFiles,
  searchMemoryFiles,
  writeMemoryFile,
} from "@/lib/business/memory-files";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

// Named memory files the agent reads on demand. Only their names and
// descriptions are in the system prompt; the content comes from these tools.
export function createMemoryFileTools(userId: string) {
  return {
    deleteMemoryFile: tool({
      description:
        "Delete a memory file the agent no longer needs. Only use this when the user asks or the file is clearly obsolete.",
      execute: async ({ name }) => {
        try {
          const deleted = await deleteMemoryFile(userId, name);
          return deleted
            ? { deleted: true, name }
            : { error: `No memory file named "${name}".` };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ name: z.string().min(1).max(64) }),
    }),

    listMemoryFiles: tool({
      description:
        "List the agent's memory files with their descriptions and last update times.",
      execute: async () => {
        const files = await listMemoryFiles(userId);
        return {
          files: files.map((file) => ({
            description: file.description,
            name: file.name,
            updatedAt: file.updatedAt.toISOString(),
          })),
        };
      },
      inputSchema: z.object({}),
    }),

    readMemoryFile: tool({
      description:
        "Read the full content of a memory file, such as instructions, profile or project notes.",
      execute: async ({ name }) => {
        try {
          const file = await getMemoryFile(userId, name);
          if (!file) {
            return { error: `No memory file named "${name}".` };
          }
          return {
            content: file.content,
            description: file.description,
            name: file.name,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ name: z.string().min(1).max(64) }),
    }),

    searchMemoryFiles: tool({
      description:
        "Search all memory files by keyword and return matching excerpts.",
      execute: async ({ query }) => {
        try {
          return { matches: await searchMemoryFiles(userId, query) };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ query: z.string().min(1).max(200) }),
    }),

    writeMemoryFile: tool({
      description:
        "Create or update a memory file. Use mode append to add to a file without rewriting it. Keep a one-line description so it can be found later.",
      execute: async ({ name, description, content, mode }) => {
        try {
          const saved = await writeMemoryFile({
            content,
            description,
            mode: mode ?? "replace",
            rawName: name,
            userId,
          });
          return { description: saved.description, name: saved.name };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        content: z.string().min(1).max(50_000),
        description: z.string().max(300).optional(),
        mode: z.enum(["replace", "append"]).optional().catch(undefined),
        name: z.string().min(1).max(64),
      }),
    }),
  };
}

export const MEMORY_FILE_TOOL_NAMES = [
  "deleteMemoryFile",
  "listMemoryFiles",
  "readMemoryFile",
  "searchMemoryFiles",
  "writeMemoryFile",
] as const;
