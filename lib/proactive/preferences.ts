import { z } from "zod";

// How often the agent checks on pending work, and how often the owner gets a
// digest. Plan limits will narrow these later; every option is open for now.
export const CHECK_IN_OPTIONS = [
  { label: "Off", value: "off" },
  { label: "Every 4 hours", value: "every-4-hours" },
  { label: "Every hour", value: "hourly" },
] as const;

export const DIGEST_OPTIONS = [
  { label: "Off", value: "off" },
  { label: "Once a day", value: "daily" },
  { label: "Every hour", value: "hourly" },
] as const;

export type CheckInFrequency = (typeof CHECK_IN_OPTIONS)[number]["value"];
export type DigestFrequency = (typeof DIGEST_OPTIONS)[number]["value"];

export type ProactivePreferences = {
  checkInFrequency: CheckInFrequency;
  digestFrequency: DigestFrequency;
};

export const DEFAULT_PREFERENCES: ProactivePreferences = {
  checkInFrequency: "every-4-hours",
  digestFrequency: "daily",
};

export const proactiveInputSchema = z.object({
  checkInFrequency: z.enum(CHECK_IN_OPTIONS.map((o) => o.value)),
  digestFrequency: z.enum(DIGEST_OPTIONS.map((o) => o.value)),
});
