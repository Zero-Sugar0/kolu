import "server-only";

import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { DEFAULT_MEMORY_FILES } from "@/lib/business/memory-defaults";
import { applyMemoryFileEdit } from "@/lib/business/memory-edit";
import { db } from "@/lib/db/queries";
import { type AgentMemoryFile, agentMemoryFile } from "@/lib/db/schema";
import { PublicError } from "@/lib/public-error";

// Named memory files the agent keeps across chats (instructions, profile,
// project notes). Every function filters on userId, like the rest of the
// business store.

export const MAX_FILE_CHARS = 50_000;
export const MAX_FILES_PER_USER = 100;

const NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;

// "Profile.md" and "profile" name the same file.
export function normalizeFileName(raw: string): string {
  const name = raw.trim().toLowerCase().replace(/\.md$/, "");
  if (!NAME_PATTERN.test(name)) {
    throw new PublicError(
      "File names use lowercase letters, numbers, dashes and underscores, up to 64 characters (for example: instructions, profile, acme-project)."
    );
  }
  return name;
}

export type MemoryFileSummary = Pick<
  AgentMemoryFile,
  "name" | "description" | "updatedAt"
>;

export function listMemoryFiles(userId: string): Promise<MemoryFileSummary[]> {
  return db
    .select({
      description: agentMemoryFile.description,
      name: agentMemoryFile.name,
      updatedAt: agentMemoryFile.updatedAt,
    })
    .from(agentMemoryFile)
    .where(eq(agentMemoryFile.userId, userId))
    .orderBy(asc(agentMemoryFile.name))
    .limit(MAX_FILES_PER_USER);
}

export async function getMemoryFile(
  userId: string,
  rawName: string
): Promise<AgentMemoryFile | undefined> {
  const name = normalizeFileName(rawName);
  const [file] = await db
    .select()
    .from(agentMemoryFile)
    .where(
      and(eq(agentMemoryFile.userId, userId), eq(agentMemoryFile.name, name))
    );
  return file;
}

export type MemoryFileWriter = "agent" | "onboarding" | "owner" | "seed";

export const MEMORY_FILE_EXISTS_ERROR =
  "A memory file with that name already exists";

export class MemoryFileExistsError extends Error {
  constructor() {
    super(MEMORY_FILE_EXISTS_ERROR);
    this.name = "MemoryFileExistsError";
  }
}

export async function writeMemoryFile({
  userId,
  rawName,
  description,
  content,
  mode,
  writtenBy = "agent",
}: {
  userId: string;
  rawName: string;
  description?: string;
  content: string;
  mode: "replace" | "append";
  writtenBy?: MemoryFileWriter;
}): Promise<AgentMemoryFile> {
  const name = normalizeFileName(rawName);
  const existing = await getMemoryFile(userId, name);

  if (!existing) {
    const count = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(agentMemoryFile)
      .where(eq(agentMemoryFile.userId, userId));
    if ((count[0]?.value ?? 0) >= MAX_FILES_PER_USER) {
      throw new PublicError(
        `You can keep at most ${MAX_FILES_PER_USER} memory files. Delete one first.`
      );
    }
  }

  const nextContent =
    mode === "append" && existing
      ? `${existing.content}\n${content}`.trim()
      : content;
  if (nextContent.length > MAX_FILE_CHARS) {
    throw new PublicError(
      `This file would be ${nextContent.length} characters. The limit is ${MAX_FILE_CHARS}. Shorten it or split it into another file.`
    );
  }

  const nextDescription = description?.trim() || existing?.description || "";
  const [saved] = await db
    .insert(agentMemoryFile)
    .values({
      content: nextContent,
      description: nextDescription,
      name,
      userId,
      writtenBy,
    })
    .onConflictDoUpdate({
      set: {
        content: nextContent,
        description: nextDescription,
        updatedAt: new Date(),
        writtenBy,
      },
      target: [agentMemoryFile.userId, agentMemoryFile.name],
    })
    .returning();
  const { indexMemoryFile } = await import("@/lib/memory/index-write");
  await indexMemoryFile({
    content: saved.content,
    fileId: saved.id,
    userId,
  }).catch(() => undefined);
  return saved;
}

// Owner create. Unlike writeMemoryFile, this never replaces a file that already
// uses the same normalized name.
export async function createMemoryFile({
  userId,
  rawName,
  description,
  content,
  writtenBy = "owner",
}: {
  userId: string;
  rawName: string;
  description?: string;
  content: string;
  writtenBy?: MemoryFileWriter;
}): Promise<AgentMemoryFile> {
  const name = normalizeFileName(rawName);
  if (content.length > MAX_FILE_CHARS) {
    throw new PublicError(
      `This file would be ${content.length} characters. The limit is ${MAX_FILE_CHARS}. Shorten it or split it into another file.`
    );
  }
  if (await getMemoryFile(userId, name)) {
    throw new MemoryFileExistsError();
  }
  const count = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(agentMemoryFile)
    .where(eq(agentMemoryFile.userId, userId));
  if ((count[0]?.value ?? 0) >= MAX_FILES_PER_USER) {
    throw new PublicError(
      `You can keep at most ${MAX_FILES_PER_USER} memory files. Delete one first.`
    );
  }
  const [saved] = await db
    .insert(agentMemoryFile)
    .values({
      content,
      description: description?.trim() || "",
      name,
      userId,
      writtenBy,
    })
    .onConflictDoNothing()
    .returning();
  if (!saved) {
    throw new MemoryFileExistsError();
  }
  const { indexMemoryFile } = await import("@/lib/memory/index-write");
  await indexMemoryFile({
    content: saved.content,
    fileId: saved.id,
    userId,
  }).catch(() => undefined);
  return saved;
}

export async function editMemoryFile({
  userId,
  rawName,
  oldString,
  newString,
  replaceAll,
}: {
  userId: string;
  rawName: string;
  oldString: string;
  newString: string;
  replaceAll?: boolean;
}): Promise<AgentMemoryFile> {
  const existing = await getMemoryFile(userId, rawName);
  if (!existing) {
    throw new PublicError(
      `No memory file named "${normalizeFileName(rawName)}".`
    );
  }
  const nextContent = applyMemoryFileEdit({
    content: existing.content,
    newString,
    oldString,
    replaceAll,
  });
  return writeMemoryFile({
    content: nextContent,
    description: existing.description,
    mode: "replace",
    rawName,
    userId,
    writtenBy: "agent",
  });
}

export function isDefaultMemoryFile(name: string): boolean {
  return DEFAULT_MEMORY_FILES.some((file) => file.name === name);
}

export async function deleteMemoryFile(
  userId: string,
  rawName: string,
  options?: { protectDefaults?: boolean }
) {
  const name = normalizeFileName(rawName);
  if (options?.protectDefaults && isDefaultMemoryFile(name)) {
    throw new PublicError(
      `The ${name} file is a default memory file. Clear its content instead of deleting it.`
    );
  }
  const deleted = await db
    .delete(agentMemoryFile)
    .where(
      and(eq(agentMemoryFile.userId, userId), eq(agentMemoryFile.name, name))
    )
    .returning({ name: agentMemoryFile.name });
  return deleted.length > 0;
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

// Case-insensitive search over file names, descriptions and content. Returns a
// short excerpt around the first match in the content.
export async function searchMemoryFiles(
  userId: string,
  query: string
): Promise<Array<{ name: string; description: string; excerpt: string }>> {
  const term = query.trim();
  if (!term) {
    return [];
  }
  try {
    const { searchMemoryFilesHybrid } = await import("@/lib/memory/search");
    const chunks = await searchMemoryFilesHybrid(userId, term);
    if (chunks.length > 0) {
      const byId = new Map(
        (
          await db
            .select()
            .from(agentMemoryFile)
            .where(eq(agentMemoryFile.userId, userId))
        ).map((file) => [file.id, file])
      );
      const seen = new Set<string>();
      const matches: Array<{
        description: string;
        excerpt: string;
        name: string;
      }> = [];
      for (const chunk of chunks) {
        const file = byId.get(chunk.fileId);
        if (!file || seen.has(file.name)) {
          continue;
        }
        seen.add(file.name);
        matches.push({
          description: file.description,
          excerpt: chunk.content.slice(0, 320),
          name: file.name,
        });
      }
      if (matches.length > 0) {
        return matches;
      }
    }
  } catch {
    // Keyword search below still runs when embeddings are missing.
  }
  const pattern = `%${escapeLike(term)}%`;
  const rows = await db
    .select()
    .from(agentMemoryFile)
    .where(
      and(
        eq(agentMemoryFile.userId, userId),
        or(
          ilike(agentMemoryFile.name, pattern),
          ilike(agentMemoryFile.description, pattern),
          ilike(agentMemoryFile.content, pattern)
        )
      )
    )
    .orderBy(desc(agentMemoryFile.updatedAt))
    .limit(10);

  const lowerTerm = term.toLowerCase();
  return rows.map((row) => {
    const index = row.content.toLowerCase().indexOf(lowerTerm);
    const start = Math.max(0, index < 0 ? 0 : index - 120);
    const excerpt = row.content.slice(start, start + 320).trim();
    return { description: row.description, excerpt, name: row.name };
  });
}

// Seeds missing starter files. Existing files are never overwritten.
export async function ensureDefaultMemoryFiles(userId: string) {
  const existing = await listMemoryFiles(userId);
  const have = new Set(existing.map((file) => file.name));
  const missing = DEFAULT_MEMORY_FILES.filter((file) => !have.has(file.name));
  if (missing.length === 0) {
    await fillOnboardingMemoryIfNeeded(userId);
    return;
  }
  await db
    .insert(agentMemoryFile)
    .values(missing.map((file) => ({ ...file, userId, writtenBy: "seed" })))
    .onConflictDoNothing();
  await fillOnboardingMemoryIfNeeded(userId);
}

async function fillOnboardingMemoryIfNeeded(userId: string) {
  const { fillOnboardingMemoryFiles } = await import(
    "@/lib/onboarding/memory-store"
  );
  await fillOnboardingMemoryFiles(userId, "backfill");
}
