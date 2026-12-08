import "server-only";

import { eq } from "drizzle-orm";
import type { OnboardingInitial } from "@/components/chat/onboarding-dialog";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { getBusinessFacts } from "@/lib/voice/store";

// What the setup dialog needs, or null once the owner has finished or skipped it.
export async function loadOnboardingState(
  userId: string
): Promise<OnboardingInitial | null> {
  const [row] = await db
    .select({
      name: user.name,
      onboardedAt: user.onboardedAt,
      timeZone: user.timeZone,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!row || row.onboardedAt) {
    return null;
  }
  const facts = await getBusinessFacts(userId);
  // The setup dialog shows which apps are already connected. If the app catalog
  // is unavailable, the apps simply show as not connected.
  const connectedApps = await getConnectedToolkitSlugs(userId).then(
    (slugs) => [...slugs],
    () => [] as string[]
  );
  return {
    businessDescription: facts.description,
    businessName: facts.name,
    connectedApps,
    hours: facts.hours,
    name: row.name ?? "",
    timeZone: row.timeZone ?? "",
  };
}
