// Rules for placing outbound calls. Pure, so they can be tested directly.
// The shared placeCall service applies them (see docs/outbound-calls-plan.md).

export const OUTBOUND_LIMITS = {
  // Outbound calls one business may place in an hour, across all its agents.
  perHour: 10,
} as const;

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
