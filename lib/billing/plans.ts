// Plan prices agreed for launch. Each plan is sold as a Polar product; the product
// ID comes from the environment so test and live products can differ.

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
    priceUsd: 299,
    productEnv: "POLAR_PRODUCT_STARTER_ID",
  },
  {
    blurb: "For a small team running missions and calls.",
    id: "growth",
    name: "Growth",
    priceUsd: 699,
    productEnv: "POLAR_PRODUCT_GROWTH_ID",
  },
  {
    blurb: "For a business running most of its work through Yed.",
    id: "business",
    name: "Business",
    priceUsd: 1999,
    productEnv: "POLAR_PRODUCT_BUSINESS_ID",
  },
];

export function findPlan(id: string): (typeof PLANS)[number] | undefined {
  return PLANS.find((plan) => plan.id === id);
}
