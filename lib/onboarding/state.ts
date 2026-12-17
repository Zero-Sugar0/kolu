import "server-only";

import { eq } from "drizzle-orm";
import type { OnboardingInitial } from "@/components/chat/onboarding-dialog";
import { getConnectedToolkitSlugs, getToolkitLogos } from "@/lib/apps";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { getBusinessFacts } from "@/lib/voice/store";

// The apps the setup dialog offers. Keep in step with APP_SECTIONS there.
const ONBOARDING_APP_SLUGS = [
  "linkedin",
  "instagram",
  "twitter",
  "facebook",
  "tiktok",
  "gmail",
  "slack",
  "googlecalendar",
  "outlook",
  "microsoft_teams",
  "notion",
  "asana",
  "trello",
  "clickup",
  "googlesheets",
  "stripe",
  "quickbooks",
  "xero",
  "ramp",
  "deel",
  "hubspot",
  "salesforce",
  "zendesk",
];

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
  // If the app catalog is unavailable, apps show as not connected, without logos.
  const connectedApps = await getConnectedToolkitSlugs(userId).then(
    (slugs) => [...slugs],
    () => [] as string[]
  );
  const appLogos = await getToolkitLogos(ONBOARDING_APP_SLUGS).catch(
    () => ({}) as Record<string, string>
  );
  return {
    appLogos,
    businessDescription: facts.description,
    businessName: facts.name,
    connectedApps,
    currency: facts.currency,
    domain: facts.domain,
    hours: facts.hours,
    industry: facts.industry,
    name: row.name ?? "",
    timeZone: row.timeZone ?? "",
  };
}
