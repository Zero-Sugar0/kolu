import {
  BROWSER_CREDIT_USD,
  CALL_MINUTES,
  MEETING_HOURS,
  MISSION_CYCLES,
} from "@/lib/billing/allowances";

export const plans = [
  {
    browserCredit: BROWSER_CREDIT_USD.starter,
    calls: CALL_MINUTES.starter,
    description: "For a focused start and a capable everyday teammate.",
    featured: false,
    id: "starter" as const,
    meetings: MEETING_HOURS.starter,
    missions: MISSION_CYCLES.starter,
    name: "Starter",
    price: "$59",
  },
  {
    browserCredit: BROWSER_CREDIT_USD.growth,
    calls: CALL_MINUTES.growth,
    description: "For a busy business ready to hand off more of the work.",
    featured: true,
    id: "growth" as const,
    meetings: MEETING_HOURS.growth,
    missions: MISSION_CYCLES.growth,
    name: "Growth",
    price: "$199",
  },
  {
    browserCredit: BROWSER_CREDIT_USD.business,
    calls: CALL_MINUTES.business,
    description: "For teams with bigger goals and more work in motion.",
    featured: false,
    id: "business" as const,
    meetings: MEETING_HOURS.business,
    missions: MISSION_CYCLES.business,
    name: "Business",
    price: "$449",
  },
];
