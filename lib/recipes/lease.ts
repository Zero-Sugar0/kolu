// Rules for claiming and recovering a recipe run. Pure, so they can be tested
// without the database. A running row that has not been touched for this long
// is treated as abandoned, the same way a follow-up lease works.

export const RECIPE_LEASE_MS = 15 * 60_000;

export function canClaimRecipeRun(
  row: { status: string; updatedAt: Date },
  now: Date
): boolean {
  if (row.status === "queued" || row.status === "failed") {
    return true;
  }
  return (
    row.status === "running" &&
    now.getTime() - row.updatedAt.getTime() >= RECIPE_LEASE_MS
  );
}
