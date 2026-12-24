import {
  AUTOMATIONS_PER_MONTH,
  BROWSER_CREDIT_USD,
  CALL_MINUTES,
  COMPOSIO_TOOL_CALLS_PER_MONTH,
  MEETING_HOURS,
} from "@/lib/billing/allowances";
import { PLAN_CREDITS } from "@/lib/billing/credit-rules";
import { CATALOG_CREDIT_USD } from "@/lib/usage/rates";

export const plans = [
  {
    automations: AUTOMATIONS_PER_MONTH.starter,
    browserCredit: BROWSER_CREDIT_USD.starter,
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
    browserCredit: BROWSER_CREDIT_USD.growth,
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
    browserCredit: BROWSER_CREDIT_USD.business,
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
