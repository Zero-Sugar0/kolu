import "server-only";
import type { PlanId } from "@/lib/billing/plans";
import { createAppPolar } from "@/lib/billing/polar-client";

// Polar meters these events. Each meter sums the `minutes` property.
const OVERAGE_EVENT = {
  browser: "kolu.browser_minutes",
  call: "kolu.call_minutes",
  meeting: "kolu.meeting_minutes",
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
