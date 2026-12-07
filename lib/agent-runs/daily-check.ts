import "server-only";

import { generateText, stepCountIs, type ToolSet } from "ai";
import { and, asc, eq, gt, isNull, lt, or } from "drizzle-orm";
import {
  DAILY_CHECK_TOOL_NAMES,
  isDailyCheckTool,
  MIN_HOURS_BETWEEN_CHECKS,
} from "@/lib/agent-runs/daily-rules";
import { loadAgentContext } from "@/lib/ai/agent-context";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { createApprovalTools } from "@/lib/ai/tools/approvals";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createOwnerNotifyTools } from "@/lib/ai/tools/owner-notify";
import { listTasks } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { listPendingApprovals } from "@/lib/missions/store";

const DUE_SOON_MS = 24 * 3_600_000;
const PAGE_SIZE = 100;

const CHECK_INSTRUCTIONS = `You are Kolu, the business teammate. This is your daily check-in for the owner. Review the items below.
You may only update a task, write a note with writeMemoryFile, ask the owner for approval, or message the owner.
You cannot place a call, join a meeting, use the browser, or run a paid lookup. If one of those is needed, call approvalRequest and stop. Do not do it yourself.
Take the safe steps yourself: mark a task done when it is clearly finished, or write a short note.
Send the owner one short message with notifyOwner only if something needs their attention today. If nothing does, do not message them.`;

// The morning tools, and nothing else. A name outside the allowlist is refused.
export function dailyCheckTools(userId: string, timeZone: string): ToolSet {
  const business = createBusinessTools(userId, timeZone);
  const memory = createMemoryFileTools(userId);
  const approvals = createApprovalTools(userId);
  const notify = createOwnerNotifyTools(userId);
  const tools = {
    approvalRequest: approvals.approvalRequest,
    listTasks: business.listTasks,
    notifyOwner: notify.notifyOwner,
    updateTask: business.updateTask,
    writeMemoryFile: memory.writeMemoryFile,
  };
  for (const name of Object.keys(tools)) {
    if (!isDailyCheckTool(name)) {
      throw new Error(`Daily check cannot use ${name}.`);
    }
  }
  if (Object.keys(tools).length !== DAILY_CHECK_TOOL_NAMES.length) {
    throw new Error("Daily check is missing one of its tools.");
  }
  return tools;
}

// Marks this check as ours. Returns the previous time so a failed run can be
// put back and tried again. A lost race returns null and does no work.
async function claimDailyCheck(
  userId: string,
  now: Date
): Promise<{ ok: false } | { ok: true; previous: Date | null }> {
  const [existing] = await db
    .select({ lastDailyCheckAt: user.lastDailyCheckAt })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!existing) {
    return { ok: false };
  }
  const claimed = await db
    .update(user)
    .set({ lastDailyCheckAt: now })
    .where(
      and(
        eq(user.id, userId),
        existing.lastDailyCheckAt
          ? eq(user.lastDailyCheckAt, existing.lastDailyCheckAt)
          : isNull(user.lastDailyCheckAt)
      )
    )
    .returning({ id: user.id });
  if (claimed.length === 0) {
    return { ok: false };
  }
  return { ok: true, previous: existing.lastDailyCheckAt };
}

async function restoreDailyCheck(
  userId: string,
  previous: Date | null,
  now: Date
) {
  await db
    .update(user)
    .set({ lastDailyCheckAt: previous })
    .where(and(eq(user.id, userId), eq(user.lastDailyCheckAt, now)));
}

// The check does nothing, and calls no model, when there is nothing to review.
// A quiet day still counts as done. Returns whether a model run happened.
export async function runDailyCheck(
  userId: string,
  now = new Date()
): Promise<boolean> {
  const claim = await claimDailyCheck(userId, now);
  if (!claim.ok) {
    return false;
  }
  try {
    return await reviewOwner(userId, now);
  } catch (error) {
    await restoreDailyCheck(userId, claim.previous, now);
    throw error;
  }
}

async function reviewOwner(userId: string, now: Date) {
  const [overdue, upcoming, approvals] = await Promise.all([
    listTasks({ limit: 20, overdueOnly: true, userId }),
    listTasks({ limit: 50, userId }),
    listPendingApprovals(userId),
  ]);
  const dueSoon = upcoming.filter(
    (task) =>
      task.dueAt &&
      !overdue.some((late) => late.id === task.id) &&
      task.dueAt.getTime() - now.getTime() <= DUE_SOON_MS &&
      task.dueAt.getTime() >= now.getTime()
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
        `Overdue task ${task.id}: ${task.title} (was due ${task.dueAt?.toISOString().slice(0, 10)})`
    ),
    ...dueSoon.map(
      (task) => `Due within a day, task ${task.id}: ${task.title}`
    ),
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
    stopWhen: stepCountIs(8),
    tools: dailyCheckTools(userId, timeZone),
  });
  console.info("[daily-check] run finished", {
    items: lines.length,
    replied: text.length > 0,
  });
  return true;
}

// Owners who have not been checked in the last 20 hours. Guests are skipped.
// Pass the last id from the previous page to walk everyone, not a fixed few.
export function ownersDueForCheck(now = new Date(), afterId?: string) {
  const cutoff = new Date(now.getTime() - MIN_HOURS_BETWEEN_CHECKS * 3_600_000);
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
        or(isNull(user.lastDailyCheckAt), lt(user.lastDailyCheckAt, cutoff)),
        ...(afterId ? [gt(user.id, afterId)] : [])
      )
    )
    .orderBy(asc(user.id))
    .limit(PAGE_SIZE);
}
