import "server-only";

import { tool } from "ai";
import { z } from "zod";
import {
  type ProactivePreferences,
  proactiveInputSchema,
} from "@/lib/proactive/preferences";
import {
  getProactivePreferences,
  saveProactivePreferences,
} from "@/lib/proactive/store";

// Lets the agent read and change the owner's check-in schedule. Off until the owner turns it on.
export function createProactiveTools(userId: string) {
  return {
    proactiveSettingsGet: tool({
      description:
        "Read the owner's check-in schedule: the times of day you check on open work (checkInTimes, 24-hour HH:MM on the quarter hour, in the owner's time zone) and the weekdays they apply to (checkInDays, 1 is Monday and 7 is Sunday). No times means off.",
      execute: async () => ({ ...(await getProactivePreferences(userId)) }),
      inputSchema: z.object({}),
    }),
    proactiveSettingsSet: tool({
      description:
        "Set when you check on the owner's open tasks and approvals. checkInTimes: any number of times, up to 12, 24-hour HH:MM on the quarter hour (for example 08:00 or 13:15). checkInDays: weekdays, 1 is Monday and 7 is Sunday. Pass an empty list of times to turn checks off. Use this only when the owner asks you to start, change or stop proactive work. Pass only the fields to change.",
      execute: async (input) => {
        const current = await getProactivePreferences(userId);
        const next: ProactivePreferences = {
          autoMemoryEnabled: current.autoMemoryEnabled,
          checkInDays: input.checkInDays ?? current.checkInDays,
          checkInTimes: input.checkInTimes ?? current.checkInTimes,
        };
        await saveProactivePreferences(userId, next);
        return { ...next };
      },
      inputSchema: z
        .object({
          checkInDays: proactiveInputSchema.shape.checkInDays.optional(),
          checkInTimes: proactiveInputSchema.shape.checkInTimes.optional(),
        })
        .refine(
          (value) =>
            value.checkInDays !== undefined || value.checkInTimes !== undefined,
          "Pass at least one setting to change."
        ),
    }),
  };
}
