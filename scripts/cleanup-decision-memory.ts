// Opt-in cleanup for leftover approval logs in business memory.
// This is not a migration and it does not run on deploy.
//
//   pnpm exec tsx --conditions=react-server scripts/cleanup-decision-memory.ts
//   pnpm exec tsx --conditions=react-server scripts/cleanup-decision-memory.ts --yes
//
// Without --yes the script only counts matching rows.

import { like, sql } from "drizzle-orm";
import { db } from "../lib/db/queries";
import { businessMemory } from "../lib/db/schema";

const APPLY = process.argv.includes("--yes");

async function main() {
  if (!process.env.POSTGRES_URL) {
    throw new Error("POSTGRES_URL is required.");
  }
  const [{ value }] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(businessMemory)
    .where(like(businessMemory.key, "decision:%"));
  const count = value ?? 0;
  console.log(`Found ${count} business memory rows with a decision: key.`);
  if (!APPLY) {
    console.log("Re-run with --yes to delete those rows.");
    return;
  }
  const deleted = await db
    .delete(businessMemory)
    .where(like(businessMemory.key, "decision:%"))
    .returning({ id: businessMemory.id });
  console.log(`Deleted ${deleted.length} decision memory rows.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
