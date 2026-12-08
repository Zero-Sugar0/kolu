import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { missionActionLog } from "@/lib/db/schema";

// The record of what each mission action did. A retried cycle asks here before it acts.
// States: started (in progress), succeeded (its output is kept), failed (it may be retried).
// A row that is still "started" after an interruption is unknown: the action may have
// happened, so it is reported and never repeated automatically.

export type ActionBegin =
  | { state: "run" }
  | { state: "done"; output: unknown }
  | { state: "unknown" };

export async function beginAction(input: {
  key: string;
  missionId: string;
  toolName: string;
}): Promise<ActionBegin> {
  const inserted = await db
    .insert(missionActionLog)
    .values({
      key: input.key,
      missionId: input.missionId,
      status: "started",
      toolName: input.toolName,
    })
    .onConflictDoNothing({ target: missionActionLog.key })
    .returning({ id: missionActionLog.id });
  if (inserted.length > 0) {
    return { state: "run" };
  }

  const [row] = await db
    .select()
    .from(missionActionLog)
    .where(eq(missionActionLog.key, input.key))
    .limit(1);
  if (!row) {
    return { state: "run" };
  }
  if (row.status === "succeeded") {
    return { output: row.output, state: "done" };
  }
  if (row.status === "failed") {
    // A failed action may be tried again. The update only succeeds if no other attempt
    // has already taken it.
    const reopened = await db
      .update(missionActionLog)
      .set({ error: null, status: "started", updatedAt: new Date() })
      .where(
        and(
          eq(missionActionLog.key, input.key),
          eq(missionActionLog.status, "failed")
        )
      )
      .returning({ id: missionActionLog.id });
    return reopened.length > 0 ? { state: "run" } : { state: "unknown" };
  }
  return { state: "unknown" };
}

export async function finishAction(
  key: string,
  output: unknown
): Promise<void> {
  await db
    .update(missionActionLog)
    .set({ output: output ?? null, status: "succeeded", updatedAt: new Date() })
    .where(eq(missionActionLog.key, key));
}

export async function failAction(key: string, error: string): Promise<void> {
  await db
    .update(missionActionLog)
    .set({
      error: error.slice(0, 1000),
      status: "failed",
      updatedAt: new Date(),
    })
    .where(eq(missionActionLog.key, key));
}
