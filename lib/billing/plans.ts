// Plan prices agreed for launch. Each plan is sold as a Polar product; the product
// ID comes from the environment so test and live products can differ.
export const TRIAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type PlanId = "starter" | "growth" | "business";

export const PLANS: {
  id: PlanId;
  name: string;
  priceUsd: number;
  productEnv: string;
  blurb: string;
}[] = [
  {
    blurb: "For a single owner getting started.",
    id: "starter",
    name: "Starter",
    priceUsd: 59,
    productEnv: "POLAR_PRODUCT_STARTER_ID",
  },
  {
    blurb: "For a small team running missions and calls.",
    id: "growth",
    name: "Growth",
    priceUsd: 199,
    productEnv: "POLAR_PRODUCT_GROWTH_ID",
  },
  {
    blurb: "For a business running most of its work through Kolu.",
    id: "business",
    name: "Business",
    priceUsd: 449,
    productEnv: "POLAR_PRODUCT_BUSINESS_ID",
  },
];

export function findPlan(id: string): (typeof PLANS)[number] | undefined {
  return PLANS.find((plan) => plan.id === id);
}

// Whole days left in the trial, counted from when the account was created.
export function trialDaysLeft(createdAt: Date, now: Date): number {
  const elapsed = now.getTime() - createdAt.getTime();
  return Math.max(0, TRIAL_DAYS - Math.floor(elapsed / DAY_MS));
}
