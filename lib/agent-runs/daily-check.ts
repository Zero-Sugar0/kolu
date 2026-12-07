import "server-only";

import { generateText, stepCountIs } from "ai";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { loadAgentContext } from "@/lib/ai/agent-context";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { listTasks } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { nativeMissionTools } from "@/lib/missions/native-tools";
import { listPendingApprovals } from "@/lib/missions/store";

const DUE_SOON_MS = 24 * 3_600_000;

const CHECK_INSTRUCTIONS = `You are Kolu, the business teammate. This is your daily check-in for the owner. Review the items below.
Take the safe steps yourself: update a task that is clearly finished, or write a short note. For anything that needs the owner's decision, call approvalRequest with a clear summary.
Send the owner one short message with notifyOwner only if something needs their attention today. If nothing does, do not message them.`;

// The check does nothing, and calls no model, when there is nothing to review. So a quiet
// day costs nothing. Returns whether a run happened.
export async function runDailyCheck(
  userId: string,
  now = new Date()
): Promise<boolean> {
  await db
    .update(user)
    .set({ lastDailyCheckAt: now })
    .where(eq(user.id, userId));

  const [overdue, upcoming, approvals] = await Promise.all([
    listTasks({ limit: 20, overdueOnly: true, userId }),
    listTasks({ limit: 50, userId }),
    listPendingApprovals(userId),
  ]);
  const dueSoon = upcoming.filter(
    (task) =>
      task.dueAt &&
      !overdue.some((late) => late.id === task.id) &&
      task.dueAt.getTime() - now.getTime() <= DUE_SOON_MS
  );
  if (overdue.length === 0 && dueSoon.length === 0 && approvals.length === 0) {
    return false;
  }

  const [row] = await db
    .select({ timeZone: user.timeZone })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const timeZone = row?.timeZone || "UTC";

  const lines = [
    ...overdue.map(
      (task) =>
        `Overdue task: ${task.title} (was due ${task.dueAt?.toISOString().slice(0, 10)})`
    ),
    ...dueSoon.map((task) => `Due within a day: ${task.title}`),
    ...approvals
      .slice(0, 10)
      .map(
        (approval) => `Waiting for the owner's approval: ${approval.summary}`
      ),
  ];

  const { text } = await generateText({
    instructions: `${CHECK_INSTRUCTIONS}\n\n${await loadAgentContext(userId, now)}`,
    model: getLanguageModel(DEFAULT_CHAT_MODEL),
    prompt: `Items to review today:\n${lines.join("\n")}`,
    stopWhen: stepCountIs(12),
    tools: nativeMissionTools(userId, timeZone),
  });
  console.info("[daily-check] run finished", {
    items: lines.length,
    replied: text.length > 0,
  });
  return true;
}

// Owners whose check is due now, in their own time zone. Guests are skipped.
export function ownersDueForCheck(now = new Date()) {
  const cutoff = new Date(now.getTime() - 20 * 3_600_000);
  return db
    .select({
      id: user.id,
      lastDailyCheckAt: user.lastDailyCheckAt,
      timeZone: user.timeZone,
    })
    .from(user)
    .where(
      and(
        eq(user.isAnonymous, false),
        or(isNull(user.lastDailyCheckAt), lt(user.lastDailyCheckAt, cutoff))
      )
    )
    .limit(500);
}
