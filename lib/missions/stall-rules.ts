// When a mission has stopped making progress. Pure, so the rule is testable.
// A mission that is paused, waiting for an outside event, or finished is not stalled.

const MIN_STALL_MINUTES = 60;
const CYCLES_BEFORE_STALL = 4;
const RENOTIFY_MS = 24 * 3_600_000;

export function stallThresholdMinutes(cycleEveryMinutes: number): number {
  return Math.max(MIN_STALL_MINUTES, cycleEveryMinutes * CYCLES_BEFORE_STALL);
}

// Progress is measured from the later of creation and the scheduled start, so a mission
// that has not started yet is not counted as idle.
export function progressBaseline(input: {
  createdAt: Date;
  lastEventAt: Date | null;
  startAt: Date | null;
}): Date {
  if (input.lastEventAt) {
    return input.lastEventAt;
  }
  const started = input.startAt ?? input.createdAt;
  return started.getTime() > input.createdAt.getTime()
    ? started
    : input.createdAt;
}

export function isStalled(input: {
  cycleEveryMinutes: number;
  lastProgressAt: Date;
  now: Date;
  startAt?: Date | null;
  status: string;
  waitKey: string | null;
}): boolean {
  if (input.status !== "active" || input.waitKey) {
    return false;
  }
  // A mission scheduled for later has not had a chance to make progress yet.
  if (input.startAt && input.startAt.getTime() > input.now.getTime()) {
    return false;
  }
  const idleMinutes =
    (input.now.getTime() - input.lastProgressAt.getTime()) / 60_000;
  return idleMinutes > stallThresholdMinutes(input.cycleEveryMinutes);
}

// The owner is told once a day at most, so a stuck mission does not flood their channel.
export function shouldNotifyStall(input: {
  notifiedAt: Date | null;
  now: Date;
}): boolean {
  return (
    !input.notifiedAt ||
    input.now.getTime() - input.notifiedAt.getTime() >= RENOTIFY_MS
  );
}
