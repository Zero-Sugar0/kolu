import "server-only";

import { tool } from "ai";
import { z } from "zod";
import {
  CHECK_IN_OPTIONS,
  DIGEST_OPTIONS,
  type ProactivePreferences,
} from "@/lib/proactive/preferences";
import {
  getProactivePreferences,
  saveProactivePreferences,
} from "@/lib/proactive/store";

const checkInValues = CHECK_IN_OPTIONS.map((o) => o.value);
const digestValues = DIGEST_OPTIONS.map((o) => o.value);

// Lets the agent read and change the owner's proactive settings. Both start
// off. Turn them on only when the owner asks for proactive work.
export function createProactiveTools(userId: string) {
  return {
    proactiveSettingsGet: tool({
      description:
        "Read the owner's proactive settings: how often you check on open work (checkInFrequency) and how often they get a digest (digestFrequency). Each is off, every-4-hours, or daily.",
      execute: async () => ({
        ...(await getProactivePreferences(userId)),
      }),
      inputSchema: z.object({}),
    }),
    proactiveSettingsSet: tool({
      description:
        "Turn on or change the owner's proactive work. checkInFrequency: how often you check on open tasks and approvals (off, every-4-hours, daily). digestFrequency: how often the owner gets a summary (off, every-4-hours, daily). Both start off. Use this only when the owner asks you to start, change or stop proactive work. Pass only the fields to change.",
      execute: async (input) => {
        const current = await getProactivePreferences(userId);
        const next: ProactivePreferences = {
          checkInFrequency: input.checkInFrequency ?? current.checkInFrequency,
          digestFrequency: input.digestFrequency ?? current.digestFrequency,
        };
        await saveProactivePreferences(userId, next);
        return { ...next };
      },
      inputSchema: z
        .object({
          checkInFrequency: z.enum(checkInValues).optional(),
          digestFrequency: z.enum(digestValues).optional(),
        })
        .refine(
          (value) =>
            value.checkInFrequency !== undefined ||
            value.digestFrequency !== undefined,
          "Pass at least one setting to change."
        ),
    }),
  };
}
