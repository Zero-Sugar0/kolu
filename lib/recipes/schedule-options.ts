// Recurring rhythms an owner can pick for a recipe. Kept apart from the prompt
// builders so a due-recipe lookup does not load the catalog.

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
