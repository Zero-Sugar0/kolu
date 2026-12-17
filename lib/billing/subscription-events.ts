import { z } from "zod";
import { PLANS, type PlanId } from "@/lib/billing/plans";

// The parts of a Polar webhook event this app reads. Polar sends snake_case
// JSON; zod keeps only these fields and drops the rest.
export const subscriptionEventSchema = z.object({
  data: z.object({
    cancel_at_period_end: z.boolean().optional(),
    current_period_end: z.string().nullable().optional(),
    current_period_start: z.string().nullable().optional(),
    customer: z
      .object({ external_id: z.string().nullable().optional() })
      .nullable()
      .optional(),
    id: z.string(),
    product_id: z.string(),
    status: z.string(),
    trial_end: z.string().nullable().optional(),
  }),
  timestamp: z.coerce.date(),
  type: z.string(),
});

export type SubscriptionEvent = z.infer<typeof subscriptionEventSchema>;

// Statuses under which the owner keeps the plan's allowances. There are no trials, so
// a trialing subscription grants nothing.
const ENTITLED_STATUSES = new Set(["active"]);

// Which of our plans a Polar product is, using the product IDs in the environment.
export function planForProductId(
  productId: string,
  env: Record<string, string | undefined>
): PlanId | null {
  // The temporary test product gives Starter access while it exists.
  if (env.POLAR_PRODUCT_TEST_ID && env.POLAR_PRODUCT_TEST_ID === productId) {
    return "starter";
  }
  const plan = PLANS.find(
    (candidate) => env[candidate.productEnv] === productId
  );
  return plan?.id ?? null;
}

// The plan an owner is entitled to right now, or null when the subscription
// does not cover one.
export function entitledPlan(
  plan: string | null,
  status: string | null
): PlanId | null {
  if (!(plan && status && ENTITLED_STATUSES.has(status))) {
    return null;
  }
  return PLANS.some((candidate) => candidate.id === plan)
    ? (plan as PlanId)
    : null;
}

// Only subscription events change the plan. Other webhook types are acknowledged and ignored.
export function isSubscriptionEvent(type: string): boolean {
  return type.startsWith("subscription.");
}
