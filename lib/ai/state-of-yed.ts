import "server-only";

import { and, count, eq, inArray } from "drizzle-orm";
import { formatAppName, formatStateOfYed } from "@/lib/ai/state-of-yed-format";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { creditStatus } from "@/lib/billing/credits";
import { db } from "@/lib/db/queries";
import { mission, plan, task } from "@/lib/db/schema";
import { loadApprovalMode } from "@/lib/decisions/approval-mode";

const CACHE_MS = 20_000;
const cache = new Map<string, { expires: number; text: string }>();

async function settled<T>(work: Promise<T>): Promise<T | undefined> {
  try {
    return await work;
  } catch {
    // A missing part is omitted from the prompt. The turn still runs.
  }
}

async function openCounts(userId: string) {
  const [tasks, plans, missions] = await Promise.all([
    db
      .select({ n: count() })
      .from(task)
      .where(
        and(
          eq(task.userId, userId),
          inArray(task.status, ["open", "in_progress"])
        )
      ),
    db
      .select({ n: count() })
      .from(plan)
      .where(and(eq(plan.userId, userId), eq(plan.status, "active"))),
    db
      .select({ n: count() })
      .from(mission)
      .where(
        and(
          eq(mission.userId, userId),
          inArray(mission.status, ["active", "waiting", "paused"])
        )
      ),
  ]);
  return {
    openMissions: Number(missions[0]?.n ?? 0),
    openPlans: Number(plans[0]?.n ?? 0),
    openTasks: Number(tasks[0]?.n ?? 0),
  };
}

export async function loadStateOfYed(userId: string): Promise<string> {
  const hit = cache.get(userId);
  if (hit && hit.expires > Date.now()) {
    return hit.text;
  }

  const [approvalMode, slugs, counts, credits] = await Promise.all([
    settled(loadApprovalMode(userId)),
    settled(getConnectedToolkitSlugs(userId)),
    settled(openCounts(userId)),
    settled(creditStatus(userId)),
  ]);

  const creditsLeftPercent =
    credits && credits.total > 0
      ? (credits.left / credits.total) * 100
      : credits && credits.left > 0
        ? 100
        : credits
          ? 0
          : undefined;

  const text = formatStateOfYed({
    approvalMode: approvalMode ?? undefined,
    connectedApps: slugs
      ? [...slugs]
          .map(formatAppName)
          .sort((left, right) => left.localeCompare(right))
      : undefined,
    creditsLeftPercent,
    openMissions: counts?.openMissions,
    openPlans: counts?.openPlans,
    openTasks: counts?.openTasks,
  });
  cache.set(userId, { expires: Date.now() + CACHE_MS, text });
  return text;
}
