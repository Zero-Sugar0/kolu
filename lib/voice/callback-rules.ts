import { z } from "zod";

// The rules for a call the agent schedules for itself. Pure, so they can be tested
// without the database. The runner in callback.ts applies them.

// A callback waiting on a blocked line (caps or calling hours) is checked again after this.
export const CALLBACK_WAIT_MINUTES = { caps: 15, hours: 30 } as const;
// A callback is checked again at most this many times before the agent gives up.
export const MAX_CALLBACK_WAITS = 96;
// After no answer, busy or a failed line, the agent tries again this many times in total.
export const MAX_NO_ANSWER_TRIES = 3;
export const NO_ANSWER_WAIT_MINUTES = 20;
// A missed inbound call is returned after this many minutes.
export const MISSED_CALL_DELAY_MINUTES = 5;

export const E164_PATTERN = /^\+[1-9]\d{6,14}$/;

export type BlockCode = "caps" | "dnc" | "hours" | "setup";

// What the runner does with a callback, given why its call cannot go out yet.
// "place" the call now, "wait" and check again, or "stop" for good.
export function nextStep(
  block: { code: BlockCode } | null
): "place" | "stop" | "wait" {
  if (!block) {
    return "place";
  }
  if (block.code === "dnc" || block.code === "setup") {
    return "stop";
  }
  return "wait";
}

// The payload is stored on a timer row. The brief is checked again when the call runs.
export const callbackPayloadSchema = z.object({
  agentId: z.string().min(1),
  attempt: z.number().int().min(0).max(MAX_CALLBACK_WAITS),
  brief: z.object({
    appSlugs: z.array(z.string()).optional(),
    callbackTries: z.number().int().min(0).max(MAX_NO_ANSWER_TRIES).optional(),
    endWhen: z.string().max(400).default(""),
    mustCollect: z.array(z.string().max(300)).max(20).default([]),
    mustNotSay: z.array(z.string().max(300)).max(20).default([]),
    mustSay: z.array(z.string().max(300)).max(20).default([]),
    purpose: z.string().min(1).max(300),
  }),
  numberId: z.string().min(1),
  retryCount: z.number().int().min(0).max(MAX_NO_ANSWER_TRIES).optional(),
  retryOfId: z.string().uuid().optional(),
  to: z.string().regex(E164_PATTERN),
});

export type CallbackPayload = z.infer<typeof callbackPayloadSchema>;

export function parseCallbackPayload(raw: string): CallbackPayload | null {
  try {
    const parsed = callbackPayloadSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// The brief for a call the agent makes on its own, with no owner-written points.
export function callbackBrief(purpose: string, callbackTries = 0) {
  return {
    callbackTries,
    endWhen: "",
    mustCollect: [] as string[],
    mustNotSay: [] as string[],
    mustSay: [] as string[],
    purpose: purpose.slice(0, 300),
  };
}

export function preserveCallbackBrief(
  brief: {
    appSlugs?: string[];
    callbackTries?: number;
    endWhen?: string;
    mustCollect?: string[];
    mustNotSay?: string[];
    mustSay?: string[];
    purpose: string;
  },
  callbackTries = 0
) {
  return {
    appSlugs: brief.appSlugs,
    callbackTries,
    endWhen: brief.endWhen ?? "",
    mustCollect: brief.mustCollect ?? [],
    mustNotSay: brief.mustNotSay ?? [],
    mustSay: brief.mustSay ?? [],
    purpose: brief.purpose.slice(0, 300),
  };
}
