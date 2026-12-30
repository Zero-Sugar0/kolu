import "server-only";

import { generateObject } from "ai";
import { and, desc, eq, gt, isNotNull, lt } from "drizzle-orm";
import { z } from "zod";
import { unattendedModelId } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { listMemory, saveMemory } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import {
  chat,
  meeting,
  memoryExtractCursor,
  message,
  user,
  voiceCall,
} from "@/lib/db/schema";
import { isSafeMemoryFact, normalizeMemoryKey } from "@/lib/memory/secrets";
import { forEachSeq } from "@/lib/memory/seq";

const IDLE_MS = 30 * 60 * 1000;
const MAX_WRITES = 8;
const MAX_SOURCES = 4;

const factSchema = z.object({
  facts: z
    .array(
      z.object({
        content: z.string().min(1).max(400),
        key: z.string().min(1).max(80),
        kind: z.enum(["company", "preference", "project", "fact"]),
      })
    )
    .max(MAX_WRITES),
});

function textFromParts(parts: unknown): string {
  if (!Array.isArray(parts)) {
    return "";
  }
  return parts
    .map((part) =>
      part && typeof part === "object" && "text" in part
        ? String((part as { text?: unknown }).text ?? "")
        : ""
    )
    .join(" ")
    .trim();
}

async function cursorFor(
  userId: string,
  source: string,
  sourceId: string
): Promise<Date | null> {
  const [row] = await db
    .select({ extractedThrough: memoryExtractCursor.extractedThrough })
    .from(memoryExtractCursor)
    .where(
      and(
        eq(memoryExtractCursor.userId, userId),
        eq(memoryExtractCursor.source, source),
        eq(memoryExtractCursor.sourceId, sourceId)
      )
    )
    .limit(1);
  return row?.extractedThrough ?? null;
}

async function markCursor(
  userId: string,
  source: string,
  sourceId: string,
  extractedThrough: Date
) {
  await db
    .insert(memoryExtractCursor)
    .values({ extractedThrough, source, sourceId, userId })
    .onConflictDoUpdate({
      set: { extractedThrough },
      target: [
        memoryExtractCursor.userId,
        memoryExtractCursor.source,
        memoryExtractCursor.sourceId,
      ],
    });
}

async function proposeFacts(transcript: string) {
  const result = await generateObject({
    model: getLanguageModel(unattendedModelId()),
    prompt: `Extract durable business facts from this finished conversation. Keep only standing preferences, roles, company facts, and recurring patterns. Skip secrets, card numbers, one-time codes, raw message bodies, one-off task chatter, and approval logs. Reuse a short key. At most ${MAX_WRITES} facts.\n\n${transcript.slice(0, 6000)}`,
    schema: factSchema,
  });
  return result.object.facts;
}

async function saveFacts(input: {
  facts: z.infer<typeof factSchema>["facts"];
  source: string;
  sourceId: string;
  userId: string;
}): Promise<number> {
  const existing = await listMemory({ userId: input.userId });
  const byKey = new Map(
    existing.map((row) => [normalizeMemoryKey(row.key), row.key])
  );
  let wrote = 0;
  await forEachSeq(input.facts, async (fact) => {
    if (wrote >= MAX_WRITES) {
      return;
    }
    const key = normalizeMemoryKey(fact.key);
    if (!isSafeMemoryFact({ content: fact.content, key })) {
      return;
    }
    const existingKey = byKey.get(key) ?? key;
    await saveMemory({
      autoSaved: true,
      content: fact.content.trim(),
      key: existingKey,
      kind: fact.kind,
      source: input.source,
      sourceId: input.sourceId,
      userId: input.userId,
    });
    byKey.set(key, existingKey);
    wrote += 1;
  });
  return wrote;
}

async function extractChat(userId: string, chatId: string, at: Date) {
  const since = await cursorFor(userId, "chat", chatId);
  const rows = await db
    .select({
      createdAt: message.createdAt,
      parts: message.parts,
      role: message.role,
    })
    .from(message)
    .where(
      and(
        eq(message.chatId, chatId),
        since ? gt(message.createdAt, since) : undefined
      )
    )
    .orderBy(message.createdAt)
    .limit(40);
  const transcript = rows
    .map((row) => `${row.role}: ${textFromParts(row.parts)}`)
    .filter((line) => line.length > 8)
    .join("\n");
  if (transcript.length < 40) {
    await markCursor(userId, "chat", chatId, at);
    return 0;
  }
  const facts = await proposeFacts(transcript);
  const wrote = await saveFacts({
    facts,
    source: "chat",
    sourceId: chatId,
    userId,
  });
  await markCursor(userId, "chat", chatId, at);
  return wrote;
}

export async function extractIdleMemory(userId: string): Promise<number> {
  const [owner] = await db
    .select({ autoMemoryEnabled: user.autoMemoryEnabled })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!owner?.autoMemoryEnabled) {
    return 0;
  }
  const idleBefore = new Date(Date.now() - IDLE_MS);
  let wrote = 0;
  const chats = await db
    .select({ id: chat.id })
    .from(chat)
    .where(eq(chat.userId, userId))
    .limit(20);
  await forEachSeq(chats, async (row) => {
    if (wrote >= MAX_WRITES) {
      return;
    }
    const [latest] = await db
      .select({ createdAt: message.createdAt })
      .from(message)
      .where(eq(message.chatId, row.id))
      .orderBy(desc(message.createdAt))
      .limit(1);
    if (!latest || latest.createdAt > idleBefore) {
      return;
    }
    wrote += await extractChat(userId, row.id, latest.createdAt);
  });

  const meetings = await db
    .select({
      endedAt: meeting.endedAt,
      id: meeting.id,
      transcript: meeting.transcript,
    })
    .from(meeting)
    .where(and(eq(meeting.userId, userId), isNotNull(meeting.endedAt)))
    .orderBy(desc(meeting.endedAt))
    .limit(MAX_SOURCES);
  await forEachSeq(meetings, async (row) => {
    if (wrote >= MAX_WRITES || !row.endedAt || row.endedAt > idleBefore) {
      return;
    }
    const seen = await cursorFor(userId, "meeting", row.id);
    if (seen && seen >= row.endedAt) {
      return;
    }
    const transcript = JSON.stringify(row.transcript ?? []).slice(0, 6000);
    if (transcript.length > 40) {
      wrote += await saveFacts({
        facts: await proposeFacts(transcript),
        source: "meeting",
        sourceId: row.id,
        userId,
      });
    }
    await markCursor(userId, "meeting", row.id, row.endedAt);
  });

  const calls = await db
    .select({
      endedAt: voiceCall.endedAt,
      id: voiceCall.id,
      transcript: voiceCall.transcript,
    })
    .from(voiceCall)
    .where(and(eq(voiceCall.userId, userId), isNotNull(voiceCall.endedAt)))
    .orderBy(desc(voiceCall.endedAt))
    .limit(MAX_SOURCES);
  await forEachSeq(calls, async (row) => {
    if (wrote >= MAX_WRITES || !row.endedAt || row.endedAt > idleBefore) {
      return;
    }
    const seen = await cursorFor(userId, "call", row.id);
    if (seen && seen >= row.endedAt) {
      return;
    }
    const transcript = JSON.stringify(row.transcript ?? []).slice(0, 6000);
    if (transcript.length > 40) {
      wrote += await saveFacts({
        facts: await proposeFacts(transcript),
        source: "call",
        sourceId: row.id,
        userId,
      });
    }
    await markCursor(userId, "call", row.id, row.endedAt);
  });
  return wrote;
}

export async function ownersForMemoryExtract(limit = 20): Promise<string[]> {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(eq(user.autoMemoryEnabled, true), lt(user.createdAt, new Date()))
    )
    .limit(limit);
  return rows.map((row) => row.id);
}
