import {
  AUTOMATIONS_PER_MONTH,
  CALL_MINUTES,
  COMPOSIO_TOOL_CALLS_PER_MONTH,
  MEETING_HOURS,
} from "@/lib/billing/allowances";
import { PLAN_CREDITS } from "@/lib/billing/credit-rules";
import { BROWSER_HOURS } from "@/lib/browser/allowance";
import { CATALOG_CREDIT_USD } from "@/lib/usage/rates";

export const plans = [
  {
    automations: AUTOMATIONS_PER_MONTH.starter,
    browserHours: BROWSER_HOURS.starter,
    calls: CALL_MINUTES.starter,
    catalogCredit: CATALOG_CREDIT_USD.starter,
    chatCredits: PLAN_CREDITS.starter,
    composioCalls: COMPOSIO_TOOL_CALLS_PER_MONTH.starter,
    description: "For a focused start and a capable everyday teammate.",
    featured: false,
    id: "starter" as const,
    meetings: MEETING_HOURS.starter,
    name: "Starter",
    price: "$299",
  },
  {
    automations: AUTOMATIONS_PER_MONTH.growth,
    browserHours: BROWSER_HOURS.growth,
    calls: CALL_MINUTES.growth,
    catalogCredit: CATALOG_CREDIT_USD.growth,
    chatCredits: PLAN_CREDITS.growth,
    composioCalls: COMPOSIO_TOOL_CALLS_PER_MONTH.growth,
    description: "For a busy business ready to hand off more of the work.",
    featured: true,
    id: "growth" as const,
    meetings: MEETING_HOURS.growth,
    name: "Growth",
    price: "$699",
  },
  {
    automations: AUTOMATIONS_PER_MONTH.business,
    browserHours: BROWSER_HOURS.business,
    calls: CALL_MINUTES.business,
    catalogCredit: CATALOG_CREDIT_USD.business,
    chatCredits: PLAN_CREDITS.business,
    composioCalls: COMPOSIO_TOOL_CALLS_PER_MONTH.business,
    description: "For teams with bigger goals and more work in motion.",
    featured: false,
    id: "business" as const,
    meetings: MEETING_HOURS.business,
    name: "Business",
    price: "$1,999",
  },
];

export type Plan = (typeof plans)[number];

const starterPlan = plans.find((plan) => plan.id === "starter");
if (!starterPlan) {
  throw new Error("Starter plan is missing");
}
export const STARTER_PLAN = starterPlan;

// The same allowance rows the pricing page shows, so the homepage cannot drift.
export function planAllowanceRows(plan: Plan) {
  return [
    {
      label: "chat credits",
      value: plan.chatCredits.toLocaleString("en-US"),
    },
    { label: "run on chat credits", value: "Missions" },
    {
      label: "automations",
      value: plan.automations.toLocaleString("en-US"),
    },
    { label: "browser hours", value: String(plan.browserHours) },
    { label: "call minutes", value: String(plan.calls) },
    { label: "meeting hours", value: String(plan.meetings) },
    { label: "free phone number", value: "1" },
    { label: "agent computer", value: "1" },
    {
      label: "Forge and Reach credit, then pay as you go",
      value: `$${plan.catalogCredit}`,
    },
    {
      label: "app tool calls",
      value: plan.composioCalls.toLocaleString("en-US"),
    },
    { label: "recipes", value: "Unlimited" },
  ];
}

export const PLAN_OVERAGE_COPY =
  "Then $0.14 a minute for calls, $0.10 an hour for browser, and $1.80 an hour for meetings.";
