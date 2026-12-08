import type { Metadata } from "next";
import { PricingPage } from "@/components/landing/pricing-page";
import { testPlanEnabled } from "@/lib/billing/checkout";

export const metadata: Metadata = {
  description:
    "Explore Kolu plans for a business teammate that researches, joins conversations, and follows through on work.",
  title: "Pricing | Kolu",
};

export default function Page() {
  return <PricingPage showTestPlan={testPlanEnabled()} />;
}
