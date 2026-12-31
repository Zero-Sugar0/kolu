import "server-only";

import { and, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { listEventFilters } from "@/lib/agent-events/filters";
import { EVENT_STALE_CLAIM_MS } from "@/lib/agent-events/sweep-rules";
import { getToolkitLogos } from "@/lib/apps";
import { loadAutopilotStatuses } from "@/lib/autopilot/store";
import { db } from "@/lib/db/queries";
import {
  agentTimer,
  backgroundFailure,
  composioTriggerEvent,
  mission,
} from "@/lib/db/schema";
import {
  listPendingApprovals,
  listUnknownApprovals,
} from "@/lib/missions/store";
import {
  listInstalledRecipes,
  listRecipeRuns,
} from "@/lib/recipes/engine-store";
import { listOpenFailures } from "@/lib/recovery/failures";
import { listTimers } from "@/lib/timers/service";

export async function loadOperationsConsole(userId: string) {
  const [
    approvals,
    unknownOutcomes,
    missions,
    recipes,
    runs,
    events,
    timers,
    autopilots,
    failures,
    filters,
  ] = await Promise.all([
    listPendingApprovals(userId),
    listUnknownApprovals(userId),
    db
      .select()
      .from(mission)
      .where(eq(mission.userId, userId))
      .orderBy(desc(mission.updatedAt))
      .limit(50),
    listInstalledRecipes(userId),
    listRecipeRuns(userId),
    db
      .select()
      .from(composioTriggerEvent)
      .where(eq(composioTriggerEvent.userId, userId))
      .orderBy(desc(composioTriggerEvent.updatedAt))
      .limit(50),
    listTimers({ includeFinished: true, userId }),
    loadAutopilotStatuses(userId),
    listOpenFailures(userId),
    listEventFilters(userId),
  ]);

  const activeMissions = missions.filter((row) =>
    ["active", "waiting", "paused"].includes(row.status)
  ).length;
  const enabledRecipes = recipes.filter(
    (row) => row.status === "enabled"
  ).length;
  const recentFailures =
    events.filter((row) => row.status === "failed" || row.deadLetteredAt)
      .length +
    timers.filter((row) => row.status === "failed").length +
    runs.filter((row) => row.status === "failed" || row.status === "dead")
      .length +
    failures.length;
  const stalledEvents = events.filter(
    (row) => row.status === "processing"
  ).length;

  // The toolkit prefix of each trigger (GMAIL_..., GOOGLECALENDAR_...) names its logo.
  const toolkits = [
    ...new Set(
      events
        .map((event) => event.triggerSlug.split("_")[0]?.toLowerCase())
        .filter((slug): slug is string => Boolean(slug))
    ),
  ];
  const toolkitLogos = await getToolkitLogos(toolkits).catch(() => ({}));

  return {
    approvals,
    autopilots,
    events,
    failures,
    filters,
    health: {
      activeAutomations: activeMissions + enabledRecipes + autopilots.length,
      pendingApprovals: approvals.length,
      recentFailures,
      stalled: stalledEvents,
    },
    missions,
    recipes,
    runs,
    timers,
    toolkitLogos,
    unknownOutcomes,
  };
}

export async function retryTriggerEvent(userId: string, eventId: string) {
  const staleBefore = new Date(Date.now() - EVENT_STALE_CLAIM_MS);
  const [row] = await db
    .update(composioTriggerEvent)
    .set({
      deadLetteredAt: null,
      error: null,
      status: "pending",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(composioTriggerEvent.id, eventId),
        eq(composioTriggerEvent.userId, userId),
        or(
          inArray(composioTriggerEvent.status, ["failed", "halted"]),
          and(
            eq(composioTriggerEvent.status, "processing"),
            lt(composioTriggerEvent.updatedAt, staleBefore)
          )
        )
      )
    )
    .returning();
  return row ?? null;
}

export async function retryTimer(userId: string, timerId: string) {
  const [row] = await db
    .update(agentTimer)
    .set({
      deadLetteredAt: null,
      error: null,
      status: "scheduled",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(agentTimer.id, timerId),
        eq(agentTimer.userId, userId),
        inArray(agentTimer.status, ["failed", "firing"])
      )
    )
    .returning();
  return row ?? null;
}

export async function countOpenFailures(userId: string) {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(backgroundFailure)
    .where(
      and(
        eq(backgroundFailure.userId, userId),
        eq(backgroundFailure.status, "open")
      )
    );
  return row?.count ?? 0;
}
