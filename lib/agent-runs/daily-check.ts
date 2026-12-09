import "server-only";

import { generateText, stepCountIs, type ToolSet } from "ai";
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import {
  DAILY_CHECK_TOOL_NAMES,
  isDailyCheckTool,
} from "@/lib/agent-runs/daily-rules";
import { formatDigest } from "@/lib/agent-runs/digest-rules";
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
import { listInvoices, markOverdueInvoices } from "@/lib/invoices/store";
import { listPendingApprovals } from "@/lib/missions/store";
import { notifyOwnerNow } from "@/lib/owner/notify";

const DUE_SOON_MS = 24 * 3_600_000;
const PAGE_SIZE = 100;

const CHECK_INSTRUCTIONS = `You are Yed, the business teammate. Review the items below for the owner.
You may only update a task, write a note with writeMemoryFile, ask the owner for approval, or message the owner.
You cannot place a call, join a meeting, use the browser, or run a paid lookup. If one of those is needed, call approvalRequest and stop. Do not do it yourself.
Take the safe steps yourself: mark a task done when it is clearly finished, or write a short note.
Send the owner one short message with notifyOwner only if something needs their attention now. If nothing does, do not message them.`;

// The review tools, and nothing else. A name outside the allowlist is refused.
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

// Each pass keeps its own timestamp, so a check-in never blocks the morning
// review or the digest. Each entry knows how to write its timestamp.
export type PassKind = "dailyCheck" | "checkIn" | "digest";

const PASSES = {
  checkIn: {
    column: user.lastCheckInAt,
    set: (at: Date | null) => ({ lastCheckInAt: at }),
  },
  dailyCheck: {
    column: user.lastDailyCheckAt,
    set: (at: Date | null) => ({ lastDailyCheckAt: at }),
  },
  digest: {
    column: user.lastDigestAt,
    set: (at: Date | null) => ({ lastDigestAt: at }),
  },
} as const;

// Marks a pass as ours. Returns the previous time so a failed run can be put
// back and tried again. A lost race returns { ok: false } and does no work.
async function claimPass(
  userId: string,
  pass: PassKind,
  now: Date
): Promise<{ ok: false } | { ok: true; previous: Date | null }> {
  const { column, set } = PASSES[pass];
  const [existing] = await db
    .select({ at: column })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!existing) {
    return { ok: false };
  }
  const claimed = await db
    .update(user)
    .set(set(now))
    .where(
      and(
        eq(user.id, userId),
        existing.at ? eq(column, existing.at) : isNull(column)
      )
    )
    .returning({ id: user.id });
  if (claimed.length === 0) {
    return { ok: false };
  }
  return { ok: true, previous: existing.at };
}

async function restorePass(
  userId: string,
  pass: PassKind,
  previous: Date | null,
  now: Date
) {
  const { column, set } = PASSES[pass];
  await db
    .update(user)
    .set(set(previous))
    .where(and(eq(user.id, userId), eq(column, now)));
}

async function runClaimed(
  userId: string,
  pass: PassKind,
  now: Date,
  work: () => Promise<boolean>
): Promise<boolean> {
  const claim = await claimPass(userId, pass, now);
  if (!claim.ok) {
    return false;
  }
  try {
    return await work();
  } catch (error) {
    await restorePass(userId, pass, claim.previous, now);
    throw error;
  }
}

// The review does nothing, and calls no model, when there is nothing to review.
// A quiet run still counts as done. Returns whether a model run happened.
export function runDailyCheck(userId: string, now = new Date()) {
  return runClaimed(userId, "dailyCheck", now, () =>
    reviewOwner(userId, now, "Morning review")
  );
}

export function runCheckIn(userId: string, now = new Date()) {
  return runClaimed(userId, "checkIn", now, () =>
    reviewOwner(userId, now, "Check-in")
  );
}

// Sends one digest built from counts. No model is called. Returns whether a
// message went out.
export function runDigest(userId: string, now = new Date()) {
  return runClaimed(userId, "digest", now, async () => {
    const text = await buildDigestText(userId, now);
    if (!text) {
      return false;
    }
    const result = await notifyOwnerNow({ text, userId });
    return result.delivered !== "none";
  });
}

async function openWork(userId: string, now: Date) {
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
  return { approvals, dueSoon, overdue };
}

async function buildDigestText(userId: string, now: Date) {
  const { approvals, dueSoon, overdue } = await openWork(userId, now);
  return formatDigest({
    dueSoon: dueSoon.map((task) => task.title),
    overdue: overdue.map((task) => task.title),
    waitingApproval: approvals.length,
  });
}

async function reviewOwner(userId: string, now: Date, label: string) {
  const { approvals, dueSoon, overdue } = await openWork(userId, now);
  // Invoices past their due date are marked overdue here, so the owner hears about money owed.
  await markOverdueInvoices(userId, now.toISOString().slice(0, 10));
  const overdueInvoices = await listInvoices({
    limit: 20,
    status: "overdue",
    userId,
  });
  if (
    overdue.length === 0 &&
    dueSoon.length === 0 &&
    approvals.length === 0 &&
    overdueInvoices.length === 0
  ) {
    return false;
  }

  const [row] = await db
    .select({ timeZone: user.timeZone })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const timeZone = row?.timeZone || "UTC";
  const lines = [
    ...overdueInvoices.map(
      (inv) =>
        `Overdue invoice ${inv.number} for ${inv.customerName}: ${inv.currency} ${inv.total} was due ${inv.dueDate}, ${inv.amountPaid} paid so far`
    ),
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
    prompt: `${label}. Items to review:\n${lines.join("\n")}`,
    stopWhen: stepCountIs(8),
    tools: dailyCheckTools(userId, timeZone),
  });
  console.info("[proactive] review finished", {
    items: lines.length,
    label,
    replied: text.length > 0,
  });
  return true;
}

// Owners to look at, one page at a time, with each one's proactive settings and
// last run times. Guests are skipped. The code checks decide what is due.
export function ownersToReview(afterId?: string) {
  return db
    .select({
      checkInFrequency: user.checkInFrequency,
      digestFrequency: user.digestFrequency,
      id: user.id,
      lastCheckInAt: user.lastCheckInAt,
      lastDailyCheckAt: user.lastDailyCheckAt,
      lastDigestAt: user.lastDigestAt,
      proactiveFailedAt: user.proactiveFailedAt,
      proactiveFailures: user.proactiveFailures,
      timeZone: user.timeZone,
    })
    .from(user)
    .where(
      and(
        eq(user.isAnonymous, false),
        ...(afterId ? [gt(user.id, afterId)] : [])
      )
    )
    .orderBy(asc(user.id))
    .limit(PAGE_SIZE);
}
