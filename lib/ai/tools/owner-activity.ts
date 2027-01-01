import { tool } from "ai";
import { z } from "zod";
import { CHUSKY_ENABLED } from "@/lib/ai/tools/chuskybrowser/for-user";
import { loadAuditRows } from "@/lib/audit/export";
import { buildOwnerDigest } from "@/lib/business/owner-digest";
import { getUserTimeZone, listTasks } from "@/lib/business/store";
import { listEvents } from "@/lib/calendar/service";
import { loadFollowupsTab } from "@/lib/followups/query";
import { forgeEnabled } from "@/lib/forge/sdk";
import { reachEnabled } from "@/lib/reach/sdk";
import { listTimers } from "@/lib/timers/service";
import { tinyfishEnabled } from "@/lib/tinyfish/client";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DETAIL = 200;

// Tools for looking at what yed has and has not got, and what it has done.
export function createActivityTools(userId: string, userTimeZone?: string) {
  return {
    activityLog: tool({
      description:
        "List what yed did recently for the owner: actions, approvals and notes, newest first, each with its outcome. Use it to answer 'what did you do' or to check that something went out. Defaults to the last 7 days.",
      execute: async ({ days, limit }) => {
        const now = new Date();
        const from = new Date(now.getTime() - (days ?? 7) * DAY_MS);
        try {
          const rows = await loadAuditRows(userId, from, now, limit ?? 50);
          return {
            entries: rows
              .sort((a, b) => b.at.getTime() - a.at.getTime())
              .slice(0, limit ?? 50)
              .map((row) => ({
                action: row.action,
                actor: row.actor,
                at: row.at.toISOString(),
                detail: row.detail.slice(0, MAX_DETAIL),
                outcome: row.outcome,
                resource: row.resource,
                source: row.source,
              })),
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        days: z.number().int().min(1).max(90).optional(),
        limit: z.number().int().min(1).max(100).optional(),
      }),
    }),

    availableCapabilities: tool({
      description:
        "Check which optional abilities are on for this business right now: web search, the browser, the app catalog search, Reach, and whether the owner's time zone is saved. Call it before promising a task that needs one of them.",
      execute: async () => ({
        browser: CHUSKY_ENABLED(),
        calendar: true,
        catalogSearch: forgeEnabled(),
        reach: reachEnabled(),
        timeZoneSaved: Boolean(await getUserTimeZone(userId)),
        webSearch: tinyfishEnabled(),
      }),
      inputSchema: z.object({}),
    }),

    ownerDigest: tool({
      description:
        "Build a short digest of what needs the owner in the next window: open and overdue tasks, calendar events, scheduled checks and follow-ups that need their check. Read only. Use it for 'what's on today' or a morning summary.",
      execute: async ({ horizonHours }) => {
        const now = new Date();
        const hours = horizonHours ?? 24;
        try {
          const [openTasks, overdue, events, timers, followups] =
            await Promise.all([
              listTasks({ limit: 100, userId }),
              listTasks({ limit: 100, overdueOnly: true, userId }),
              listEvents({
                from: now,
                to: new Date(now.getTime() + hours * 60 * 60 * 1000),
                userId,
              }),
              listTimers({ includeFinished: false, userId }),
              loadFollowupsTab({ page: 1, selectedKey: null, userId }),
            ]);
          const zone = userTimeZone ?? "UTC";
          const digest = buildOwnerDigest({
            events: events.map((event) => ({
              startsAt: event.startsAt,
              title: event.title,
            })),
            followupsNeedingCheck: followups.rows
              .filter((row) => row.state === "check")
              .map((row) => ({
                label: row.label,
                stateLabel: row.stateLabel,
              })),
            horizonHours: hours,
            now,
            openTasks: openTasks.map((task) => ({
              dueAt: task.dueAt,
              priority: task.priority,
              title: task.title,
            })),
            overdueTasks: overdue.length,
            timers: timers.map((timer) => ({
              fireAt: timer.fireAt,
              kind: timer.kind,
              label: timer.label,
            })),
            timeZone: zone,
          });
          return {
            ...digest,
            timeZone: zone,
            timeZoneSaved: Boolean(userTimeZone),
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        horizonHours: z.number().int().min(1).max(168).optional(),
      }),
    }),
  };
}
