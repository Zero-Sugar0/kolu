// Rules for placing outbound calls. Pure, so they can be tested directly. The
// shared placeCall service applies them (see docs/outbound-calls-plan.md).

export const OUTBOUND_LIMITS = {
  // Calls one business may have open at once.
  openAtOnce: 3,
  // Calls one callee number may receive from one business in a day.
  perCalleePerDay: 2,
  // Outbound calls one business may place in a day.
  perDay: 100,
  // Outbound calls one business may place in an hour, across all its agents.
  perHour: 10,
} as const;

export const CALLING_HOURS = { fromHour: 8, toHour: 21 } as const;

const E164 = /^\+[1-9]\d{6,14}$/;

export type OutboundDecision = { ok: true } | { ok: false; reason: string };

// An agent may only call two kinds of number: the number that called in (to
// call the caller back), or the business's own transfer number. Anything else
// is refused, so a caller cannot make the agent dial arbitrary numbers.
export function checkOutboundDestination(input: {
  callerNumber: string;
  direction: "inbound" | "outbound";
  to: string;
  transferNumber: string | null;
}): OutboundDecision {
  if (!E164.test(input.to)) {
    return {
      ok: false,
      reason:
        "That number is not in full international form. Ask for it again.",
    };
  }
  const allowed = new Set<string>();
  if (input.direction === "inbound" && E164.test(input.callerNumber)) {
    allowed.add(input.callerNumber);
  }
  if (input.transferNumber) {
    allowed.add(input.transferNumber);
  }
  if (!allowed.has(input.to)) {
    return {
      ok: false,
      reason:
        "You can only call back the caller or the business's own number. Offer to take a message instead.",
    };
  }
  return { ok: true };
}

// True when the callee's local hour is inside the calling window.
export function isWithinCallingHours(now: Date, timeZone: string): boolean {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone,
    }).format(now)
  );
  return hour >= CALLING_HOURS.fromHour && hour < CALLING_HOURS.toHour;
}

export type OutboundCounts = {
  calleeToday: number;
  day: number;
  doNotCall: boolean;
  hour: number;
  open: number;
};

// Applies the caps and the do-not-call list. Hours are checked separately, so the
// caller can say which rule refused the call.
export function checkOutboundCaps(counts: OutboundCounts): OutboundDecision {
  if (counts.doNotCall) {
    return {
      ok: false,
      reason: "That number is on this business's do-not-call list.",
    };
  }
  if (counts.hour >= OUTBOUND_LIMITS.perHour) {
    return {
      ok: false,
      reason: `This business has reached ${OUTBOUND_LIMITS.perHour} calls this hour. Try again later.`,
    };
  }
  if (counts.day >= OUTBOUND_LIMITS.perDay) {
    return {
      ok: false,
      reason: `This business has reached ${OUTBOUND_LIMITS.perDay} calls today.`,
    };
  }
  if (counts.calleeToday >= OUTBOUND_LIMITS.perCalleePerDay) {
    return {
      ok: false,
      reason: `This number has already been called ${OUTBOUND_LIMITS.perCalleePerDay} times today.`,
    };
  }
  if (counts.open >= OUTBOUND_LIMITS.openAtOnce) {
    return {
      ok: false,
      reason: `${OUTBOUND_LIMITS.openAtOnce} calls are already open. Wait for one to finish.`,
    };
  }
  return { ok: true };
}
