import "server-only";

import type { AgentTimer } from "@/lib/db/schema";
import {
  readableFollowupLabel,
  reminderSourceKey,
} from "@/lib/followups/chase-rules";
import { resolveFollowupCheckTitle } from "@/lib/followups/check-title";

const FOLLOWUP_KEY_IN_LABEL =
  /Follow-up check:\s*((?:call|meeting):[0-9a-f-]+)/i;

function followupKeyFromTimer(timer: AgentTimer): string | null {
  try {
    const value = JSON.parse(timer.payload) as { followupKey?: unknown };
    if (typeof value.followupKey === "string") {
      return value.followupKey;
    }
  } catch {
    // Fall through to the label.
  }
  const match = timer.label.match(FOLLOWUP_KEY_IN_LABEL);
  return match?.[1] ?? null;
}

export async function presentWorkbookReminders(
  userId: string,
  timers: AgentTimer[]
) {
  const keys = [
    ...new Set(
      timers
        .map((timer) => followupKeyFromTimer(timer))
        .filter((key): key is string => Boolean(key))
    ),
  ];
  const titles = new Map<string, string>();
  for (const key of keys) {
    // biome-ignore lint/performance/noAwaitInLoops: each follow-up key resolves its title once
    titles.set(key, await resolveFollowupCheckTitle(userId, key));
  }
  return timers.map((timer) => {
    const followupKey = followupKeyFromTimer(timer);
    const label = followupKey
      ? (titles.get(followupKey) ?? readableFollowupLabel(timer.label))
      : readableFollowupLabel(timer.label);
    return {
      cron: timer.cron,
      error: timer.error,
      fireAt: timer.fireAt?.toISOString() ?? null,
      firedAt: timer.firedAt?.toISOString() ?? null,
      id: timer.id,
      idempotencyKey: timer.idempotencyKey,
      kind: timer.kind,
      label: timer.kind === "followup" ? label : timer.label,
      payload: timer.payload,
      result: timer.result,
      sourceKey: reminderSourceKey({
        idempotencyKey: timer.idempotencyKey,
        payload: timer.payload,
      }),
      status: timer.status,
    };
  });
}
