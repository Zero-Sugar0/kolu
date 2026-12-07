import "server-only";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { type BusinessFacts, EMPTY_BUSINESS } from "@/lib/voice/business";
import { getBusinessFacts, saveBusinessFacts } from "@/lib/voice/store";

// Each step sends only its own fields, so every business field is optional and
// an empty value leaves the saved one unchanged.
const businessStepSchema = z.object({
  description: z.string().trim().max(2000).optional(),
  hours: z.string().trim().max(500).optional(),
  name: z.string().trim().max(120).optional(),
});

export const onboardingInputSchema = z.object({
  business: businessStepSchema.optional(),
  complete: z.boolean().optional(),
  name: z.string().trim().max(80).optional(),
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

  if (input.business) {
    const current: BusinessFacts =
      (await getBusinessFacts(userId)) ?? EMPTY_BUSINESS;
    const provided = Object.entries(input.business).filter(
      ([, value]) => value !== undefined && value !== ""
    );
    const merged: BusinessFacts = {
      ...current,
      ...Object.fromEntries(provided),
    };
    await saveBusinessFacts(userId, merged);
  }
}

export async function isOnboarded(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ onboardedAt: user.onboardedAt })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return Boolean(row?.onboardedAt);
}
