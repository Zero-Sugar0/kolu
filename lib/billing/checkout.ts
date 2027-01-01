import "server-only";

import { checkoutSuccessUrl } from "@/lib/billing/checkout-url";
import { createAppPolar } from "@/lib/billing/polar-client";
import { findPlan, type PlanId } from "./plans";

// Creates a Polar checkout for one plan and returns the hosted payment URL.
// The customer is linked to the Yed user by ID, so payments map back to them.
export function createPlanCheckout(input: {
  email: string;
  plan: PlanId;
  userId: string;
}): Promise<string> {
  const plan = findPlan(input.plan);
  if (!plan) {
    throw new BillingNotConfiguredError();
  }
  return createProductCheckout({
    ...input,
    productId: process.env[plan.productEnv],
  });
}

// The temporary $1 test plan, shown only while POLAR_PRODUCT_TEST_ID is set.
export function testPlanEnabled(): boolean {
  return Boolean(process.env.POLAR_PRODUCT_TEST_ID);
}

export function createTestCheckout(input: {
  email: string;
  userId: string;
}): Promise<string> {
  return createProductCheckout({
    ...input,
    productId: process.env.POLAR_PRODUCT_TEST_ID,
  });
}

export function createTopUpCheckout(input: {
  email: string;
  productId: string;
  userId: string;
}): Promise<string> {
  return createProductCheckout(input);
}

async function createProductCheckout(input: {
  email: string;
  productId: string | undefined;
  userId: string;
}): Promise<string> {
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  const { productId } = input;
  if (!(accessToken && productId)) {
    throw new BillingNotConfiguredError();
  }

  const polar = createAppPolar(accessToken);
  const checkout = await polar.checkouts.create({
    customer_email: input.email,
    external_customer_id: input.userId,
    products: [productId],
    success_url: checkoutSuccessUrl(),
  });
  if (!checkout.url) {
    throw new Error("Polar did not return a checkout URL");
  }
  return checkout.url;
}

export class BillingNotConfiguredError extends Error {
  constructor() {
    super("Billing is not configured yet.");
    this.name = "BillingNotConfiguredError";
  }
}
