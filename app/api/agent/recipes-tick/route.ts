import { verifyQStashAppRouter } from "@/lib/qstash/verify";
import { listDueRecipes } from "@/lib/recipes/engine-store";
import { wakeRecipeDispatch } from "@/lib/recipes/tick-schedule";

// Hourly worker tick. Lists due recipes on the shared database and wakes the
// primary Vercel recipes route only when something is due. start() stays on
// Vercel, where Workflow runs.
export const maxDuration = 60;

async function handler() {
  const due = await listDueRecipes();
  if (due.length === 0) {
    return Response.json({ due: 0, woke: false });
  }
  await wakeRecipeDispatch();
  return Response.json({ due: due.length, woke: true });
}

export const POST = verifyQStashAppRouter(handler);
