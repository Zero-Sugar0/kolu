// Non-destructive backfill: fill profile, business, and brand-voice from
// onboarding answers when those files are still the seeded default.
//
//   pnpm exec tsx --conditions=react-server scripts/backfill-onboarding-memory.ts
//
// Existing agent or owner writing is left unchanged.

import { isNotNull } from "drizzle-orm";
import { ensureDefaultMemoryFiles } from "../lib/business/memory-files";
import { db } from "../lib/db/queries";
import { user } from "../lib/db/schema";
import { fillOnboardingMemoryFiles } from "../lib/onboarding/memory-store";

async function main() {
  if (!process.env.POSTGRES_URL) {
    throw new Error("POSTGRES_URL is required.");
  }
  const owners = await db
    .select({ id: user.id })
    .from(user)
    .where(isNotNull(user.onboardedAt));
  await Promise.all(
    owners.map(async (owner) => {
      await ensureDefaultMemoryFiles(owner.id);
      await fillOnboardingMemoryFiles(owner.id, "backfill");
    })
  );
  console.log(`Checked ${owners.length} onboarded owners.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
