import { z } from "zod";

// How often the agent checks on open work, and how often the owner gets a
// digest. Both start off: the owner turns them on, or asks the agent to.
export const CHECK_IN_OPTIONS = [
  { label: "Off", value: "off" },
  { label: "Every 4 hours", value: "every-4-hours" },
  { label: "Once a day", value: "daily" },
] as const;

export const DIGEST_OPTIONS = [
  { label: "Off", value: "off" },
  { label: "Every 4 hours", value: "every-4-hours" },
  { label: "Once a day", value: "daily" },
] as const;

export type CheckInFrequency = (typeof CHECK_IN_OPTIONS)[number]["value"];
export type DigestFrequency = (typeof DIGEST_OPTIONS)[number]["value"];

export type ProactivePreferences = {
  checkInFrequency: CheckInFrequency;
  digestFrequency: DigestFrequency;
};

export const DEFAULT_PREFERENCES: ProactivePreferences = {
  checkInFrequency: "off",
  digestFrequency: "off",
};

export const proactiveInputSchema = z.object({
  checkInFrequency: z.enum(CHECK_IN_OPTIONS.map((o) => o.value)),
  digestFrequency: z.enum(DIGEST_OPTIONS.map((o) => o.value)),
});
