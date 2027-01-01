import { describeInZone } from "@/lib/business/owner-time";

export type DigestTask = {
  dueAt: Date | null;
  priority: string;
  title: string;
};
export type DigestEvent = { startsAt: Date; title: string };
export type DigestTimer = { fireAt: Date | null; kind: string; label: string };
export type DigestFollowup = { label: string; stateLabel: string };

export type OwnerDigestInput = {
  events: DigestEvent[];
  followupsNeedingCheck: DigestFollowup[];
  horizonHours?: number;
  now: Date;
  openTasks: DigestTask[];
  overdueTasks: number;
  timeZone: string;
  timers: DigestTimer[];
};

// One short digest of what needs the owner's attention in the next window.
// Every line comes from records the agent already reads, so nothing is invented.
export function buildOwnerDigest(input: OwnerDigestInput) {
  const horizonMs = (input.horizonHours ?? 24) * 60 * 60 * 1000;
  const horizon = input.now.getTime() + horizonMs;
  const inWindow = (date: Date | null) =>
    date !== null &&
    date.getTime() >= input.now.getTime() &&
    date.getTime() <= horizon;

  const events = input.events
    .filter((event) => inWindow(event.startsAt))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const dueTasks = input.openTasks
    .filter((task) => task.dueAt !== null && task.dueAt.getTime() <= horizon)
    .sort((a, b) => (a.dueAt?.getTime() ?? 0) - (b.dueAt?.getTime() ?? 0));
  const timers = input.timers
    .filter((timer) => inWindow(timer.fireAt))
    .sort((a, b) => (a.fireAt?.getTime() ?? 0) - (b.fireAt?.getTime() ?? 0));

  const lines: string[] = [];
  if (input.overdueTasks > 0) {
    lines.push(`${input.overdueTasks} overdue task(s).`);
  }
  for (const task of dueTasks.slice(0, 5)) {
    lines.push(
      `Task due ${describeInZone(task.dueAt as Date, input.timeZone)}: ${task.title} (${task.priority}).`
    );
  }
  for (const event of events.slice(0, 5)) {
    lines.push(
      `Event ${describeInZone(event.startsAt, input.timeZone)}: ${event.title}.`
    );
  }
  for (const timer of timers.slice(0, 5)) {
    lines.push(
      `Check ${describeInZone(timer.fireAt as Date, input.timeZone)}: ${timer.label}.`
    );
  }
  for (const item of input.followupsNeedingCheck.slice(0, 5)) {
    lines.push(
      `Follow-up needs your check: ${item.label} (${item.stateLabel}).`
    );
  }
  if (lines.length === 0) {
    lines.push("Nothing needs you in this window.");
  }

  return {
    counts: {
      events: events.length,
      followupsNeedingCheck: input.followupsNeedingCheck.length,
      openTasks: input.openTasks.length,
      overdueTasks: input.overdueTasks,
      timers: timers.length,
    },
    horizonHours: input.horizonHours ?? 24,
    lines,
  };
}
