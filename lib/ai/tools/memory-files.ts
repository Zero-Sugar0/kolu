import { tool } from "ai";
import { z } from "zod";
import {
  deleteMemoryFile,
  editMemoryFile,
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
        "Delete a memory file. This is a deletion: ask the owner with approvalRequest and delete only after they approve. Do not delete a file because it looks obsolete.",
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

    editMemoryFile: tool({
      description:
        "Change one passage in a memory file. Pass the exact old_string and the new_string. Fails if old_string is missing, or if it matches more than once unless replace_all is true. Use append on writeMemoryFile to add text, editMemoryFile to change a passage, and writeMemoryFile replace only for a full rewrite.",
      execute: async ({ name, old_string, new_string, replace_all }) => {
        try {
          const saved = await editMemoryFile({
            newString: new_string,
            oldString: old_string,
            rawName: name,
            replaceAll: replace_all,
            userId,
          });
          return { description: saved.description, name: saved.name };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        name: z.string().min(1).max(64),
        new_string: z.string().max(50_000),
        old_string: z.string().min(1).max(50_000),
        replace_all: z.boolean().optional(),
      }),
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
        "Search memory files by keyword and meaning, and return matching excerpts.",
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
        "Create a memory file, append to one, or replace the whole file. Use mode append to add text. Use editMemoryFile to change a passage. Use mode replace only for a full rewrite. Keep a one-line description so it can be found later.",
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
  "editMemoryFile",
  "listMemoryFiles",
  "readMemoryFile",
  "searchMemoryFiles",
  "writeMemoryFile",
] as const;
