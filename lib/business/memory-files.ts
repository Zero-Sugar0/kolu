import "server-only";

import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { type AgentMemoryFile, agentMemoryFile } from "@/lib/db/schema";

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
    throw new Error(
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

export async function writeMemoryFile({
  userId,
  rawName,
  description,
  content,
  mode,
}: {
  userId: string;
  rawName: string;
  description?: string;
  content: string;
  mode: "replace" | "append";
}): Promise<AgentMemoryFile> {
  const name = normalizeFileName(rawName);
  const existing = await getMemoryFile(userId, name);

  if (!existing) {
    const count = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(agentMemoryFile)
      .where(eq(agentMemoryFile.userId, userId));
    if ((count[0]?.value ?? 0) >= MAX_FILES_PER_USER) {
      throw new Error(
        `You can keep at most ${MAX_FILES_PER_USER} memory files. Delete one first.`
      );
    }
  }

  const nextContent =
    mode === "append" && existing
      ? `${existing.content}\n${content}`.trim()
      : content;
  if (nextContent.length > MAX_FILE_CHARS) {
    throw new Error(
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
    })
    .onConflictDoUpdate({
      set: {
        content: nextContent,
        description: nextDescription,
        updatedAt: new Date(),
      },
      target: [agentMemoryFile.userId, agentMemoryFile.name],
    })
    .returning();
  return saved;
}

export async function deleteMemoryFile(userId: string, rawName: string) {
  const name = normalizeFileName(rawName);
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

// Starter files for a user with no memory yet. The agent keeps the profile and
// notes current, and the user can edit instructions.
const DEFAULT_MEMORY_FILES = [
  {
    content:
      "# Instructions\n\n- Be proactive: suggest the next useful step and follow up on open tasks.\n- Keep answers concise. Give a candid view when a plan has a problem.\n- Never invent figures, customers, deadlines or records.\n- Confirm with the user before anything that spends money.\n- Set a timer to check back on long-running work.",
    description:
      "How Kolu should work with this user. Edit it when the user sets a preference.",
    name: "instructions",
  },
  {
    content: "# Profile\n\nNothing recorded yet.",
    description:
      "Who the user is and what their business does. Append durable facts as you learn them.",
    name: "profile",
  },
  {
    content: "# Notes\n",
    description:
      "Dated log of finished work and follow-ups. Append a line after significant work.",
    name: "notes",
  },
];

// Seeds the starter files when the user has no memory files yet.
export async function ensureDefaultMemoryFiles(userId: string) {
  const existing = await listMemoryFiles(userId);
  if (existing.length > 0) {
    return;
  }
  await db
    .insert(agentMemoryFile)
    .values(DEFAULT_MEMORY_FILES.map((file) => ({ ...file, userId })))
    .onConflictDoNothing();
}
