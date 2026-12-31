import "server-only";
import type { PlanId } from "@/lib/billing/plans";
import { createAppPolar } from "@/lib/billing/polar-client";

// Polar meters these events. Each meter sums the `minutes` property.
const OVERAGE_EVENT = {
  browser: "yed.browser_minutes",
  call: "yed.call_minutes",
  catalog: "yed.catalog_overage_cents",
  extra_number: "yed.extra_number_cents",
  meeting: "yed.meeting_minutes",
} as const;

export type OverageMeter = keyof typeof OVERAGE_EVENT;

export type PolarOverageEvent = {
  external_customer_id: string;
  external_id?: string;
  metadata: Record<string, number>;
  name: string;
};

type PolarIngest = (events: PolarOverageEvent[]) => Promise<void>;

let ingestOverride: PolarIngest | null = null;

// Tests replace Polar ingest so a retry can be asserted without a network call.
export function setPolarIngestForTests(ingest: PolarIngest | null) {
  ingestOverride = ingest;
}

async function ingestPolarEvents(events: PolarOverageEvent[]) {
  if (ingestOverride) {
    await ingestOverride(events);
    return;
  }
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error("POLAR_ACCESS_TOKEN is not set");
  }
  const polar = createAppPolar(accessToken);
  await polar.events.ingest({ events });
}

async function sendOverage(input: {
  amount: number;
  event: PolarOverageEvent;
  meter: OverageMeter;
  plan: PlanId | null;
  required: boolean;
}) {
  if (!(input.plan && Number.isFinite(input.amount) && input.amount > 0)) {
    return;
  }
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!(ingestOverride || accessToken)) {
    if (input.required) {
      throw new Error("POLAR_ACCESS_TOKEN is not set; overage not sent");
    }
    console.warn("[billing] POLAR_ACCESS_TOKEN is not set; overage not sent");
    return;
  }
  try {
    await ingestPolarEvents([input.event]);
  } catch (error) {
    if (input.required) {
      throw error;
    }
    console.warn(
      "[billing] could not send overage to Polar",
      input.meter,
      error
    );
  }
}

// Sends minutes past the plan's included amount to Polar, which bills them on
// the subscription. Only owners with an active plan are billed. Usage
// stays in the app. Browser reports still log a failure. Call and meeting
// reports pass required so the webhook can retry.
export async function reportOverageMinutes(input: {
  externalId?: string;
  meter: OverageMeter;
  minutes: number;
  plan: PlanId | null;
  required?: boolean;
  userId: string;
}) {
  await sendOverage({
    amount: input.minutes,
    event: {
      external_customer_id: input.userId,
      ...(input.externalId ? { external_id: input.externalId } : {}),
      metadata: { minutes: input.minutes },
      name: OVERAGE_EVENT[input.meter],
    },
    meter: input.meter,
    plan: input.plan,
    required: Boolean(input.required),
  });
}

// Sends a charge in whole cents to a Polar meter that sums cents: catalog overage, and
// extra phone numbers. Catalog reports still log a failure. Extra-number reports
// pass required so the monthly job can retry.
export async function reportOverageCents(input: {
  cents: number;
  externalId?: string;
  meter: "catalog" | "extra_number";
  plan: PlanId | null;
  required?: boolean;
  userId: string;
}) {
  await sendOverage({
    amount: input.cents,
    event: {
      external_customer_id: input.userId,
      ...(input.externalId ? { external_id: input.externalId } : {}),
      metadata: { cents: input.cents },
      name: OVERAGE_EVENT[input.meter],
    },
    meter: input.meter,
    plan: input.plan,
    required: Boolean(input.required),
  });
}
