import { tool } from "ai";
import { z } from "zod";
import type { AgentTimer } from "@/lib/db/schema";
import { ownerCron } from "@/lib/timers/cron-zone";
import {
  cancelTimer,
  listTimers,
  MAX_DELAY_SECONDS,
  scheduleRecurring,
  scheduleTimer,
} from "@/lib/timers/service";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function summarize(timer: AgentTimer) {
  return {
    cron: timer.cron,
    error: timer.error,
    fireAt: timer.fireAt?.toISOString() ?? null,
    id: timer.id,
    kind: timer.kind,
    label: timer.label,
    result: timer.result,
    status: timer.status,
  };
}

// Timers are scoped to the signed-in user and to the chat they were set in,
// so a check reports back in the conversation that asked for it.
export function createTimerTools(
  userId: string,
  chatId?: string,
  timeZone?: string
) {
  return {
    timerCancel: tool({
      description:
        "Cancel a scheduled timer or recurring check by its id. Works on both one-time and recurring timers.",
      execute: async ({ timerId }) => {
        try {
          const timer = await cancelTimer({ timerId, userId });
          return timer
            ? { timer: summarize(timer) }
            : { error: "Timer not found." };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ timerId: z.uuid() }),
    }),

    timerList: tool({
      description:
        "List this user's timers. By default only active ones are returned. Set includeFinished to see past results.",
      execute: async ({ includeFinished }) => {
        const timers = await listTimers({
          includeFinished: includeFinished ?? false,
          userId,
        });
        return { timers: timers.map(summarize) };
      },
      inputSchema: z.object({ includeFinished: z.boolean().optional() }),
    }),

    timerRecurring: tool({
      description:
        "Set a recurring check on a cron schedule in the owner's own time zone, for example '0 9 * * 1-5' for weekdays at 09:00 local time. Write the cron in local time; do not convert it to UTC. Each run checks the payload and posts the result to this chat. Use only when the user asks for something repeated. Returns an error if the owner's time zone is not set.",
      execute: async (input) => {
        const zoned = ownerCron(input.cron, timeZone);
        if (!zoned.cron) {
          return { error: zoned.error };
        }
        try {
          const timer = await scheduleRecurring({
            chatId,
            cron: zoned.cron,
            label: input.label,
            payload: input.payload,
            userId,
          });
          return { timer: summarize(timer) };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        cron: z.string().min(9).max(120),
        label: z.string().min(1).max(120),
        payload: z.string().min(1).max(2000),
      }),
    }),
    timerSet: tool({
      description:
        "Set a one-time timer to wake yourself up later and check on something. Use it after starting a long job, such as npm run build or a dev server, or after any step that needs follow-up. Pick delaySeconds to match how long the work should take (for example 90 for about a minute and a half, 300 for five minutes). When it fires, you run the check and the result is posted to this chat. Use kind reminder for plain reminders that need no tools.",
      execute: async (input) => {
        try {
          const { timer, created } = await scheduleTimer({
            chatId,
            delaySeconds: input.delaySeconds,
            idempotencyKey: input.idempotencyKey,
            kind: input.kind,
            label: input.label,
            payload: input.payload,
            userId,
          });
          return { created, timer: summarize(timer) };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        delaySeconds: z.number().int().min(1).max(MAX_DELAY_SECONDS),
        idempotencyKey: z.string().min(1).max(120).optional(),
        kind: z.enum(["reminder", "check"]).catch("check"),
        label: z.string().min(1).max(120),
        payload: z
          .string()
          .min(1)
          .max(2000)
          .describe(
            "For a check: what to look at and what to report. For a reminder: the text to show."
          ),
      }),
    }),
  };
}

export const TIMER_TOOL_NAMES = [
  "timerSet",
  "timerRecurring",
  "timerCancel",
  "timerList",
] as const;
