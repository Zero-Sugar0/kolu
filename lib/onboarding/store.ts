import "server-only";

import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { ensureDefaultMemoryFiles } from "@/lib/business/memory-files";
import { db } from "@/lib/db/queries";
import { knowledgeEntry, user } from "@/lib/db/schema";
import { syncBusinessProfile } from "@/lib/knowledge/business-profile";
import { KNOWLEDGE_CONTENT_MAX } from "@/lib/knowledge/rules";
import { createKnowledge } from "@/lib/knowledge/store";
import {
  SETUP_REMINDER_TITLE,
  setupReminder,
} from "@/lib/onboarding/completeness";
import {
  fillOnboardingMemoryFiles,
  loadOnboardingMemoryInput,
} from "@/lib/onboarding/memory-store";
import {
  COMMUNICATION_STYLE_TITLE,
  communicationStyleNote,
} from "@/lib/onboarding/style";
import {
  type BusinessFacts,
  EMPTY_BUSINESS,
  isCurrencyCode,
  normalizeDomain,
} from "@/lib/voice/business";
import { getBusinessFacts, saveBusinessFacts } from "@/lib/voice/store";

// Each step sends only its own fields, so every business field is optional and
// an empty value leaves the saved one unchanged.
const businessStepSchema = z.object({
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isCurrencyCode, "Choose a currency from the list.")
    .optional(),
  description: z.string().trim().max(2000).optional(),
  domain: z
    .string()
    .trim()
    .max(253)
    .refine(
      (value) => normalizeDomain(value) !== null,
      "Enter a website like example.com."
    )
    .optional(),
  hours: z.string().trim().max(500).optional(),
  industry: z.string().trim().max(120).optional(),
  name: z.string().trim().max(120).optional(),
});

// Title of the entry that holds notes pasted during onboarding. Saving again
// replaces it, so going back and forth never duplicates notes.
export const ONBOARDING_NOTES_TITLE = "Onboarding notes";

export const onboardingInputSchema = z.object({
  business: businessStepSchema.optional(),
  complete: z.boolean().optional(),
  knowledge: z.string().trim().max(KNOWLEDGE_CONTENT_MAX).optional(),
  name: z.string().trim().max(80).optional(),
  // The required facts the owner left empty when they finished or skipped setup.
  skipped: z.array(z.string().trim().max(120)).max(12).optional(),
  // How Yed sounds to customers and the team.
  style: z
    .object({
      avoid: z.string().trim().max(500).optional(),
      languages: z.string().trim().max(200).optional(),
      tone: z.enum(["friendly", "professional", "direct"]).optional(),
    })
    .optional(),
  timeZone: z
    .string()
    .trim()
    .max(100)
    .refine(isValidTimeZone, "Choose a valid time zone.")
    .optional(),
});

export type OnboardingInput = z.infer<typeof onboardingInputSchema>;

export function isValidTimeZone(zone: string): boolean {
  try {
    const resolved = new Intl.DateTimeFormat("en", {
      timeZone: zone,
    }).resolvedOptions().timeZone;
    return Boolean(resolved);
  } catch {
    return false;
  }
}

// Saves whatever the step provided, keeps the rest, and marks onboarding done
// when the owner finishes or skips setup.
export async function saveOnboarding(
  userId: string,
  input: OnboardingInput
): Promise<void> {
  const previousMemory = await loadOnboardingMemoryInput(userId);
  const changes: Partial<typeof user.$inferInsert> = { updatedAt: new Date() };
  if (input.name !== undefined && input.name !== "") {
    changes.name = input.name;
  }
  if (input.timeZone !== undefined) {
    changes.timeZone = input.timeZone;
  }
  if (input.complete) {
    changes.onboardedAt = new Date();
  }
  if (Object.keys(changes).length > 1) {
    await db.update(user).set(changes).where(eq(user.id, userId));
  }

  // Finishing or skipping setup records what is still missing, so Yed can ask for it later. A setup that
  // is complete clears the note.
  if (input.complete) {
    const reminder = setupReminder(input.skipped ?? []);
    if (reminder) {
      const created = await createKnowledge(
        userId,
        {
          content: reminder,
          tags: ["onboarding"],
          title: SETUP_REMINDER_TITLE,
        },
        "owner"
      );
      await db
        .delete(knowledgeEntry)
        .where(
          and(
            eq(knowledgeEntry.userId, userId),
            eq(knowledgeEntry.title, SETUP_REMINDER_TITLE),
            ne(knowledgeEntry.id, created.id)
          )
        );
    } else {
      await db
        .delete(knowledgeEntry)
        .where(
          and(
            eq(knowledgeEntry.userId, userId),
            eq(knowledgeEntry.title, SETUP_REMINDER_TITLE)
          )
        );
    }
  }

  if (input.knowledge) {
    const created = await createKnowledge(
      userId,
      {
        content: input.knowledge,
        tags: ["onboarding"],
        title: ONBOARDING_NOTES_TITLE,
      },
      "owner"
    );
    await db
      .delete(knowledgeEntry)
      .where(
        and(
          eq(knowledgeEntry.userId, userId),
          eq(knowledgeEntry.title, ONBOARDING_NOTES_TITLE),
          ne(knowledgeEntry.id, created.id)
        )
      );
  }

  // The owner\'s style is saved as a knowledge entry, so Yed reads it with the rest of what it knows.
  if (input.style) {
    const note = communicationStyleNote(input.style);
    if (note) {
      const created = await createKnowledge(
        userId,
        {
          content: note,
          tags: ["onboarding"],
          title: COMMUNICATION_STYLE_TITLE,
        },
        "owner"
      );
      await db
        .delete(knowledgeEntry)
        .where(
          and(
            eq(knowledgeEntry.userId, userId),
            eq(knowledgeEntry.title, COMMUNICATION_STYLE_TITLE),
            ne(knowledgeEntry.id, created.id)
          )
        );
    }
  }

  if (input.business) {
    const current: BusinessFacts =
      (await getBusinessFacts(userId)) ?? EMPTY_BUSINESS;
    const provided = Object.entries(input.business)
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([key, value]) =>
        key === "domain" ? [key, normalizeDomain(String(value))] : [key, value]
      );
    const merged: BusinessFacts = {
      ...current,
      ...Object.fromEntries(provided),
    };
    await saveBusinessFacts(userId, merged);
    await syncBusinessProfile(userId, merged).catch((error) =>
      console.error("[knowledge] could not sync business settings", error)
    );
  }

  await ensureDefaultMemoryFiles(userId);
  await fillOnboardingMemoryFiles(userId, "save", previousMemory);
}

export async function isOnboarded(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ onboardedAt: user.onboardedAt })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return Boolean(row?.onboardedAt);
}
