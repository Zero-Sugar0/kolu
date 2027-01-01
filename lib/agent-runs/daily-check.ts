import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import "server-only";

import { generateText, stepCountIs, type ToolSet } from "ai";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import {
  formatCheckInLines,
  freshSuggestionSubjects,
  mergeCheckInItems,
  suggestionSubject,
} from "@/lib/agent-runs/app-sweep-rules";
import { runConnectedAppSweeps } from "@/lib/agent-runs/app-sweeps";
import { latestDueSlot } from "@/lib/agent-runs/check-in-slots";
import {
  DAILY_CHECK_TOOL_NAMES,
  isDailyCheckTool,
  localHour,
  overdueForReview,
} from "@/lib/agent-runs/daily-rules";
import { loadAgentContext } from "@/lib/ai/agent-context";
import { DAILY_CHECK_MAX_STEPS } from "@/lib/ai/budgets";
import {
  capHandoffNote,
  inspectLoop,
  stallStopWhen,
} from "@/lib/ai/loop-guard";
import { unattendedModelId } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { readOnlyAppsTools } from "@/lib/ai/subagents/apps";
import { createApprovalTools } from "@/lib/ai/tools/approvals";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createCalendarTools } from "@/lib/ai/tools/calendar";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createOwnerNotifyTools } from "@/lib/ai/tools/owner-notify";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { ensureDefaultMemoryFiles } from "@/lib/business/memory-files";
import { MEMORY_POLICY } from "@/lib/business/memory-policy";
import { listTasks, openTaskCounts } from "@/lib/business/store";
import { collectAttention, weeklyCallCounts } from "@/lib/dashboard/attention";
import { weekKey } from "@/lib/dashboard/trend-rules";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { withRoutedSkill } from "@/lib/decisions/skill-router";
import {
  describeRecentApprovalDecisions,
  listPendingApprovals,
  listRecentDecidedApprovals,
} from "@/lib/missions/store";
import { checkInNoticeKey, weeklyNoticeKey } from "@/lib/owner/notice-rules";
import { notifyOwnerNow } from "@/lib/owner/notify";
import {
  loadRecentSuggestionSubjects,
  loadSurfacedAt,
  markSurfaced,
} from "@/lib/owner/surfaced";
import {
  approvalSubject,
  freshSubjects,
  taskSubject,
} from "@/lib/owner/surfaced-rules";
import { gateBackgroundTools } from "@/lib/policy/gate";
import { skillInstructions } from "@/lib/skills/catalog";
import { withSkillGate } from "@/lib/skills/gate";

const DUE_SOON_MS = 24 * 3_600_000;

export const CHECK_INSTRUCTIONS = `You are Yed, the business teammate, reviewing things for the owner. Find what needs the owner's attention, offer to handle it, and take the safe steps yourself.

What you can do:
- Read open tasks, business memory, memory files, and the knowledge base. Update a task, or save a short durable fact or note.
${MEMORY_POLICY}
- The connected-app sweep already ran. Trust the ranked list. You may run ONE extra read-only app check only for a connected app the list says was not swept.
- Reads and drafts-as-proposals are fine. Never send, change, pay or book anything in an app.
- For each actionable item, say what you would do. When you can prepare the work safely, draft it, then raise ONE approvalRequest per action. Sends, payments, and changes stay gated by the owner's approval mode.
- Message the owner (notifyOwner) once.

Be specific: name the item, say what changed or why it matters, and give one next step. Never send a general summary such as 'you have some tasks'. Start from the 'Needs attention' list, which is already ranked.

How to work:
- A task is done only when the record or the owner shows it is. Otherwise leave it open and say so.
- Keep the message short. Lead with the most important item, give at most three items, and end with one suggested next step. Do not show internal IDs.
- Never stay silent and never send filler. If nothing needs attention, send one short all-clear line plus ONE concrete suggestion grounded in the business goals, memory files, open work, and recent activity. Offer to do that suggestion. Do not repeat a suggestion listed as recently used.`;

// The review tools, and nothing else. A name outside the allowlist is refused.
export async function dailyCheckTools(
  userId: string,
  timeZone: string,
  noticeKey?: string
): Promise<ToolSet> {
  const business = createBusinessTools(userId, timeZone);
  const calendar = createCalendarTools(userId, { timeZone });
  const memory = createMemoryFileTools(userId);
  const knowledge = createKnowledgeTools(userId);
  const approvals = createApprovalTools(userId);
  const notify = createOwnerNotifyTools(userId, { dedupeKey: noticeKey });
  const tools = {
    approvalRequest: approvals.approvalRequest,
    calendarList: calendar.calendarList,
    editMemoryFile: memory.editMemoryFile,
    knowledgeSearch: knowledge.knowledgeSearch,
    listMemory: business.listMemory,
    listMemoryFiles: memory.listMemoryFiles,
    listTasks: business.listTasks,
    notifyOwner: notify.notifyOwner,
    readMemoryFile: memory.readMemoryFile,
    saveMemory: business.saveMemory,
    searchMemoryFiles: memory.searchMemoryFiles,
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
  // The owner's connected apps, read-only: searches and reads, never a change.
  const apps = readOnlyAppsTools(await getAppsAgentTools(userId));
  return gateBackgroundTools(
    withSkillGate(
      { ...tools, ...apps, ...skillTools },
      { scope: userId, userId }
    ),
    {
      chatId: null,
      surface: "daily-check",
      userId,
    }
  );
}

// Each pass keeps its own timestamp, so a check-in never blocks the morning
// review or the digest. Each entry knows how to write its timestamp.
export type PassKind = "checkIn";

const PASSES = {
  checkIn: {
    column: user.lastCheckInAt,
    set: (at: Date | null) => ({ lastCheckInAt: at }),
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
    .select({
      at: column,
      checkInDays: user.checkInDays,
      checkInTimes: user.checkInTimes,
      timeZone: user.timeZone,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!existing) {
    return { ok: false };
  }
  // Compare against the value we just read, and when a slot is due also
  // require lastCheckInAt to still sit before that slot. A second overlapping
  // tick that re-reads the timestamp written by the first claim then loses.
  const slot = latestDueSlot({
    days: existing.checkInDays,
    now,
    times: existing.checkInTimes,
    timeZone: existing.timeZone || "UTC",
  });
  const claimed = await db
    .update(user)
    .set(set(now))
    .where(
      and(
        eq(user.id, userId),
        existing.at ? eq(column, existing.at) : isNull(column),
        slot ? or(isNull(column), lt(column, slot)) : undefined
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

export function runCheckIn(userId: string, now = new Date()) {
  return runClaimed(userId, "checkIn", now, () =>
    reviewOwner(userId, now, "Check-in")
  );
}

async function openWork(userId: string, now: Date) {
  const [overdue, upcoming, approvals] = await Promise.all([
    // The store's maximum, so the overdue count is accurate. The review
    // prompt lists only a few of them (see overdueForReview).
    listTasks({ limit: 200, overdueOnly: true, userId }),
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

const ATTENTION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

// Monday, from 8 in the morning in the owner's time zone: one summary of the week, sent once.
async function weeklySummary(userId: string, now: Date, timeZone: string) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
  }).format(now);
  if (weekday !== "Monday" || localHour(now, timeZone) < 8) {
    return;
  }
  const key = `weekly:${weekKey(now)}`;
  if ((await loadSurfacedAt(userId, [key])).has(key)) {
    return;
  }
  const { current, previous } = await weeklyCallCounts(userId, now);
  const [openCounts, pending] = await Promise.all([
    openTaskCounts(userId, now),
    listPendingApprovals(userId),
  ]);
  const open = openCounts.reduce((sum, row) => sum + row.total, 0);
  const trend =
    current === previous
      ? "the same as the week before"
      : current > previous
        ? `up from ${previous} the week before`
        : `down from ${previous} the week before`;
  await notifyOwnerNow({
    dedupeKey: weeklyNoticeKey(weekKey(now)),
    text: `Week in review: ${current} calls, ${trend}. ${open} open tasks. ${pending.length} approvals waiting for you.`,
    userId,
  });
  await markSurfaced(userId, [key], now);
}

async function reviewOwner(userId: string, now: Date, label: string) {
  if (!(await entitledPlanFor(userId))) {
    return false;
  }
  const [zone] = await db
    .select({ timeZone: user.timeZone })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  await weeklySummary(userId, now, zone?.timeZone || "UTC");
  const { approvals, dueSoon, overdue } = await openWork(userId, now);
  const attention = await collectAttention({
    now,
    since: new Date(now.getTime() - ATTENTION_WINDOW_MS),
    userId,
  });
  const connected = [...(await getConnectedToolkitSlugs(userId))];
  const [zoneRow] = await db
    .select({
      checkInDays: user.checkInDays,
      checkInTimes: user.checkInTimes,
      timeZone: user.timeZone,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const timeZone = zoneRow?.timeZone || "UTC";
  const sweeps = await runConnectedAppSweeps({
    connected,
    now,
    timeZone,
    userId,
  });

  // Each item has a subject. Anything the owner was shown in the last day is not shown again,
  // so a check-in only brings up what is new or still open after a day.
  const keys = [
    ...overdue.map((task) => taskSubject(task.id, "overdue")),
    ...dueSoon.map((task) => taskSubject(task.id, "due-soon")),
    ...approvals.map((approval) => approvalSubject(approval.id)),
    ...attention.map((item) => item.subject),
    ...sweeps.findings.map((item) => item.subject),
  ];
  const fresh = freshSubjects(keys, await loadSurfacedAt(userId, keys), now);
  const freshOverdue = overdue.filter((task) =>
    fresh.has(taskSubject(task.id, "overdue"))
  );
  const freshDue = dueSoon.filter((task) =>
    fresh.has(taskSubject(task.id, "due-soon"))
  );
  const freshApprovals = approvals.filter((approval) =>
    fresh.has(approvalSubject(approval.id))
  );
  const freshAttention = attention.filter((item) => fresh.has(item.subject));
  const freshFindings = sweeps.findings.filter((item) =>
    fresh.has(item.subject)
  );
  const ranked = mergeCheckInItems({
    attention: freshAttention,
    findings: freshFindings,
  });

  const hasWork =
    freshOverdue.length > 0 ||
    freshDue.length > 0 ||
    freshApprovals.length > 0 ||
    ranked.length > 0;

  const slot = latestDueSlot({
    days: zoneRow?.checkInDays ?? [],
    now,
    times: zoneRow?.checkInTimes ?? [],
    timeZone,
  });
  await ensureDefaultMemoryFiles(userId);
  const recentDecisions = describeRecentApprovalDecisions(
    await listRecentDecidedApprovals(userId)
  );
  const review = overdueForReview(freshOverdue);
  const shownApprovals = freshApprovals.slice(0, 10);
  const unswept = connected.filter((slug) => !sweeps.swept.includes(slug));
  const recentSuggestions = await loadRecentSuggestionSubjects(userId);
  const suggestionTimes = await loadSurfacedAt(userId, recentSuggestions);
  const reusableSuggestions = [
    ...freshSuggestionSubjects(recentSuggestions, suggestionTimes, now),
  ];
  const blockedSuggestions = recentSuggestions.filter(
    (subject) => !reusableSuggestions.includes(subject)
  );
  const lines = [
    ...(connected.length > 0
      ? [`Connected apps: ${connected.sort().join(", ")}.`]
      : []),
    ...formatCheckInLines(ranked),
    ...review.listed.map(
      (task) =>
        `Overdue task: ${task.title} (was due ${task.dueAt?.toISOString().slice(0, 10)})`
    ),
    ...(review.hidden > 0
      ? [
          `${review.hidden} more overdue tasks are not listed here. Use listTasks with overdueOnly to see them.`,
        ]
      : []),
    ...freshDue.map((task) => `Due within a day: ${task.title}`),
    ...shownApprovals.map(
      (approval) => `Waiting for the owner's approval: ${approval.summary}`
    ),
    ...(sweeps.failed.length > 0
      ? [
          `These connected apps could not be swept this time: ${sweeps.failed.join(", ")}.`,
        ]
      : []),
    ...(unswept.length > 0
      ? [
          `You may run ONE read-only check for a connected app that was not fully swept: ${unswept.join(", ")}.`,
        ]
      : []),
    ...(blockedSuggestions.length > 0
      ? [
          `Do not repeat these recent suggestions: ${blockedSuggestions.join(", ")}.`,
        ]
      : []),
    ...(recentDecisions ? [recentDecisions] : []),
  ];
  // Only what was listed is marked as shown, so anything cut from the list comes up next time.
  const shownKeys = [
    ...ranked.map((item) => item.subject),
    ...review.listed.map((task) => taskSubject(task.id, "overdue")),
    ...freshDue.map((task) => taskSubject(task.id, "due-soon")),
    ...shownApprovals.map((approval) => approvalSubject(approval.id)),
  ];

  const result = await generateText({
    instructions: await withRoutedSkill(
      `${CHECK_INSTRUCTIONS}\n\n${skillInstructions()}\n\n${await loadAgentContext(userId, now)}`,
      lines.join("\n"),
      { userId }
    ),
    model: getLanguageModel(unattendedModelId()),
    prompt: `${label}. ${hasWork ? "Items to review" : "Nothing needs attention. Send one short all-clear line plus one concrete suggestion"}:\n${lines.join("\n")}`,
    repairToolCall: repairInvalidToolInput,
    stopWhen: [stepCountIs(DAILY_CHECK_MAX_STEPS), stallStopWhen()],
    tools: await dailyCheckTools(
      userId,
      timeZone,
      slot ? checkInNoticeKey(slot) : undefined
    ),
  });
  const text = capHandoffNote({
    inspection: inspectLoop({
      maxSteps: DAILY_CHECK_MAX_STEPS,
      steps: result.steps,
    }),
    surface: "daily-check",
    text: result.text,
  });
  if (!hasWork && text) {
    shownKeys.push(suggestionSubject(text));
  }
  await markSurfaced(userId, shownKeys, now);
  console.info("[proactive] review finished", {
    apps: connected.length,
    items: lines.length,
    label,
    replied: text.length > 0,
  });
  return true;
}
