// Running a recipe on a schedule, or as a mission. Each option is a prompt the agent acts on with the
// tools it already has: a recurring timer for a schedule, and the mission tools for a mission. Pure,
// so the wording is tested.

import type { Recipe } from "@/lib/recipes/catalog";
import { buildRecipePrompt } from "@/lib/recipes/rules";

export const SCHEDULE_OPTIONS = [
  { id: "daily", label: "Every day", phrase: "every day" },
  {
    id: "weekdays",
    label: "Every weekday",
    phrase: "every weekday, Monday to Friday",
  },
  { id: "every-3-days", label: "Every 3 days", phrase: "every 3 days" },
  { id: "weekly", label: "Every week", phrase: "once a week, on Monday" },
  {
    id: "twice-weekly",
    label: "Twice a week",
    phrase: "twice a week, on Monday and Thursday",
  },
  {
    id: "monthly",
    label: "Every month",
    phrase: "on the first day of each month",
  },
] as const;

export type ScheduleOptionId = (typeof SCHEDULE_OPTIONS)[number]["id"];

export function scheduleOption(id: string) {
  return SCHEDULE_OPTIONS.find((option) => option.id === id) ?? null;
}

// A recurring timer that runs the recipe on the chosen rhythm, and posts each result.
export function buildScheduledPrompt(
  recipe: Recipe,
  option: (typeof SCHEDULE_OPTIONS)[number]
): string {
  return [
    `Set up a recurring timer that runs this recipe ${option.phrase}.`,
    "When it fires, run the recipe below in full, and post the result to my linked channel or this chat.",
    "Keep the schedule as set; do not run the recipe now unless I ask.",
    "",
    buildRecipePrompt(recipe),
  ].join("\n");
}

// A mission that runs the recipe's steps to completion, with the plan set first.
export function buildMissionPrompt(recipe: Recipe): string {
  return [
    "Create a mission from this recipe. Set its plan first with missionPlan, using the steps below.",
    "Run it until every step is done, post an update after each cycle, and tell me when it finishes.",
    "",
    buildRecipePrompt(recipe),
  ].join("\n");
}
