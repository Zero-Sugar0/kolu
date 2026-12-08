import { createAppPolar } from "@/lib/billing/polar-client";
import { findPlan, type PlanId } from "./plans";

// Creates a Polar checkout for one plan and returns the hosted payment URL.
// The customer is linked to the Kolu user by ID, so payments map back to them.
export async function createPlanCheckout(input: {
  email: string;
  origin: string;
  plan: PlanId;
  userId: string;
}): Promise<string> {
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  const plan = findPlan(input.plan);
  if (!(accessToken && plan)) {
    throw new BillingNotConfiguredError();
  }
  const productId = process.env[plan.productEnv];
  if (!productId) {
    throw new BillingNotConfiguredError();
  }

  const polar = createAppPolar(accessToken);
  const checkout = await polar.checkouts.create({
    customer_email: input.email,
    external_customer_id: input.userId,
    products: [productId],
    success_url: `${input.origin}/usage?tab=billing&checkout=success`,
  });
  if (!checkout.url) {
    throw new Error("Polar did not return a checkout URL");
  }
  return checkout.url;
}

export class BillingNotConfiguredError extends Error {
  constructor() {
    super("Billing is not configured yet.");
  }
}
