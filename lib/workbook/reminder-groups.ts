import { reminderSourceKey } from "@/lib/followups/chase-rules";

export type GroupableReminder = {
  cron: string | null;
  error: string | null;
  fireAt: string | null;
  firedAt: string | null;
  id: string;
  idempotencyKey?: string | null;
  kind: string;
  label: string;
  payload?: string | null;
  result: string | null;
  sourceKey?: string | null;
  status:
    | "scheduling"
    | "scheduled"
    | "firing"
    | "done"
    | "failed"
    | "cancelled";
};

export type CollapsedReminder<T extends GroupableReminder> = T & {
  lastSentAt: string | null;
  nudgeCount: number;
  sourceKey: string;
};

function reminderTime(reminder: GroupableReminder): number {
  const value = reminder.firedAt ?? reminder.fireAt;
  return value ? new Date(value).getTime() : 0;
}

export function reminderGroupKey(reminder: GroupableReminder): string {
  if (reminder.sourceKey) {
    return reminder.sourceKey;
  }
  return (
    reminderSourceKey({
      idempotencyKey: reminder.idempotencyKey,
      payload: reminder.payload,
    }) || reminder.id
  );
}

// One list row per source. Old hourly duplicates collapse to the latest status.
export function collapseReminders<T extends GroupableReminder>(
  reminders: T[]
): CollapsedReminder<T>[] {
  const groups = new Map<string, T[]>();
  for (const reminder of reminders) {
    if (reminder.status === "cancelled") {
      continue;
    }
    const key = reminderGroupKey(reminder);
    const list = groups.get(key) ?? [];
    list.push(reminder);
    groups.set(key, list);
  }
  const collapsed: CollapsedReminder<T>[] = [];
  for (const [sourceKey, rows] of groups) {
    const sorted = [...rows].sort(
      (left, right) => reminderTime(right) - reminderTime(left)
    );
    const [latest] = sorted;
    if (!latest) {
      continue;
    }
    const sent = rows.filter((row) => row.status === "done");
    const lastSent = sent
      .map((row) => row.firedAt)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1);
    collapsed.push({
      ...latest,
      lastSentAt: lastSent ?? latest.firedAt,
      nudgeCount: Math.max(sent.length, latest.status === "done" ? 1 : 0),
      sourceKey,
    });
  }
  return collapsed.sort(
    (left, right) => reminderTime(right) - reminderTime(left)
  );
}
