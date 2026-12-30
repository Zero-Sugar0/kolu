import { z } from "zod";
import {
  normaliseCheckInDays,
  normaliseCheckInTimes,
} from "@/lib/agent-runs/check-in-slots";

// The owner's check-in schedule: the times of day the agent checks on open work, and the
// weekdays they apply to. Any number of times up to twelve, on the quarter hour, in the
// owner's time zone. No times means off. Shared by the settings screen and the server.

export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];
export const MAX_TIMES = 12;

export type ProactivePreferences = {
  autoMemoryEnabled: boolean;
  checkInDays: number[];
  checkInTimes: string[];
};

export const DEFAULT_PREFERENCES: ProactivePreferences = {
  autoMemoryEnabled: true,
  checkInDays: ALL_DAYS,
  checkInTimes: [],
};

// Starting points. The owner can change any of them afterwards.
export const SCHEDULE_PRESETS = [
  { label: "Off", times: [] as string[] },
  { label: "Morning", times: ["08:00"] },
  { label: "Morning and evening", times: ["08:00", "17:00"] },
  { label: "Every 4 hours", times: ["08:00", "12:00", "16:00", "20:00"] },
];

export const proactiveInputSchema = z.object({
  autoMemoryEnabled: z.boolean().optional(),
  checkInDays: z
    .array(z.number().int())
    .refine(
      (days) => normaliseCheckInDays(days) !== null,
      "Choose at least one day, from Monday (1) to Sunday (7)."
    ),
  checkInTimes: z
    .array(z.string())
    .refine(
      (times) => normaliseCheckInTimes(times) !== null,
      "Choose up to 12 times on the quarter hour, like 08:00 or 13:15."
    ),
});
