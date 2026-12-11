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

// Sends minutes past the plan's included amount to Polar, which bills them on
// the subscription. Only owners with an active plan are billed. Trial usage
// stays in the app. Never throws: a failed report is logged, and the usage row
// in the app is still written.
export async function reportOverageMinutes(input: {
  meter: OverageMeter;
  minutes: number;
  plan: PlanId | null;
  userId: string;
}) {
  if (!(input.plan && Number.isFinite(input.minutes) && input.minutes > 0)) {
    return;
  }
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    console.warn("[billing] POLAR_ACCESS_TOKEN is not set; overage not sent");
    return;
  }
  try {
    const polar = createAppPolar(accessToken);
    await polar.events.ingest({
      events: [
        {
          external_customer_id: input.userId,
          metadata: { minutes: input.minutes },
          name: OVERAGE_EVENT[input.meter],
        },
      ],
    });
  } catch (error) {
    console.warn(
      "[billing] could not send overage to Polar",
      input.meter,
      error
    );
  }
}

// Sends a charge in whole cents to a Polar meter that sums cents: catalog overage, and
// extra phone numbers. Same rules as minutes: only paying owners, and never throws.
export async function reportOverageCents(input: {
  cents: number;
  meter: "catalog" | "extra_number";
  plan: PlanId | null;
  userId: string;
}) {
  if (!(input.plan && Number.isFinite(input.cents) && input.cents > 0)) {
    return;
  }
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    console.warn("[billing] POLAR_ACCESS_TOKEN is not set; overage not sent");
    return;
  }
  try {
    const polar = createAppPolar(accessToken);
    await polar.events.ingest({
      events: [
        {
          external_customer_id: input.userId,
          metadata: { cents: Math.round(input.cents) },
          name: OVERAGE_EVENT[input.meter],
        },
      ],
    });
  } catch (error) {
    console.warn(
      "[billing] could not send overage to Polar",
      input.meter,
      error
    );
  }
}
