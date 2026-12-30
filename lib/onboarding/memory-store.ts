import "server-only";

import { and, eq } from "drizzle-orm";
import { getMemoryFile, writeMemoryFile } from "@/lib/business/memory-files";
import { db } from "@/lib/db/queries";
import { knowledgeEntry, user } from "@/lib/db/schema";
import {
  ONBOARDING_MEMORY_FILES,
  type OnboardingMemoryInput,
  renderOnboardingMemoryFiles,
  shouldWriteOnboardingMemoryFile,
} from "@/lib/onboarding/memory-fill";
import {
  COMMUNICATION_STYLE_TITLE,
  type OwnerStyle,
} from "@/lib/onboarding/style";
import { EMPTY_BUSINESS } from "@/lib/voice/business";
import { getBusinessFacts } from "@/lib/voice/store";

async function knowledgeContent(
  userId: string,
  title: string
): Promise<string> {
  const [row] = await db
    .select({ content: knowledgeEntry.content })
    .from(knowledgeEntry)
    .where(
      and(eq(knowledgeEntry.userId, userId), eq(knowledgeEntry.title, title))
    )
    .limit(1);
  return row?.content ?? "";
}

function styleFromNote(note: string): OwnerStyle | undefined {
  if (!note.trim()) {
    return;
  }
  const style: OwnerStyle = {};
  if (/Tone: Warm and personal/i.test(note)) {
    style.tone = "friendly";
  } else if (/Tone: Formal and courteous/i.test(note)) {
    style.tone = "professional";
  } else if (/Tone: Brief and to the point/i.test(note)) {
    style.tone = "direct";
  }
  const languages = note.match(/Languages: ([^.]+)\./);
  if (languages?.[1]) {
    style.languages = languages[1].trim();
  }
  const avoid = note.match(/Never say or promise: (.+)\./);
  if (avoid?.[1]) {
    style.avoid = avoid[1].trim();
  }
  return style.tone || style.languages || style.avoid ? style : undefined;
}

export async function loadOnboardingMemoryInput(
  userId: string
): Promise<OnboardingMemoryInput> {
  const [facts, [row], notes, styleNote] = await Promise.all([
    getBusinessFacts(userId),
    db
      .select({ name: user.name, timeZone: user.timeZone })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1),
    knowledgeContent(userId, "Onboarding notes"),
    knowledgeContent(userId, COMMUNICATION_STYLE_TITLE),
  ]);
  return {
    facts: facts ?? EMPTY_BUSINESS,
    notes,
    ownerName: row?.name ?? "",
    style: styleFromNote(styleNote),
    timeZone: row?.timeZone ?? "",
  };
}

export async function fillOnboardingMemoryFiles(
  userId: string,
  mode: "backfill" | "save",
  previous?: OnboardingMemoryInput
): Promise<void> {
  const nextInput = await loadOnboardingMemoryInput(userId);
  const nextFiles = renderOnboardingMemoryFiles(nextInput);
  const previousFiles = previous ? renderOnboardingMemoryFiles(previous) : null;

  await Promise.all(
    ONBOARDING_MEMORY_FILES.map(async (name) => {
      const next = nextFiles[name];
      const existing = await getMemoryFile(userId, name);
      if (
        existing?.writtenBy === "agent" ||
        existing?.writtenBy === "owner" ||
        !next ||
        !shouldWriteOnboardingMemoryFile({
          content: existing?.content,
          mode,
          name,
          next,
          previousOnboardingContent: previousFiles?.[name] ?? existing?.content,
        })
      ) {
        return;
      }
      await writeMemoryFile({
        content: next,
        description: existing?.description,
        mode: "replace",
        rawName: name,
        userId,
        writtenBy: "onboarding",
      });
    })
  );
}
