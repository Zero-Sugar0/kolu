// The business the owner's agents speak for. One profile per owner, shared by
// every agent and every call. Pure, so the browser and tests can import it.
export type BusinessFacts = {
  address: string;
  description: string;
  hours: string;
  name: string;
  policies: string;
};

export const EMPTY_BUSINESS: BusinessFacts = {
  address: "",
  description: "",
  hours: "",
  name: "",
  policies: "",
};

export const WEEK_DAYS = [
  ["mon", "Monday"],
  ["tue", "Tuesday"],
  ["wed", "Wednesday"],
  ["thu", "Thursday"],
  ["fri", "Friday"],
  ["sat", "Saturday"],
  ["sun", "Sunday"],
] as const;

export type WeekDay = (typeof WEEK_DAYS)[number][0];
export type DayHours = { open: string; close: string } | null;
export type WeekHours = Record<WeekDay, DayHours>;

// The starting point for an owner who has not set hours yet.
export const STARTER_WEEK: WeekHours = {
  fri: { close: "17:00", open: "09:00" },
  mon: { close: "17:00", open: "09:00" },
  sat: null,
  sun: null,
  thu: { close: "17:00", open: "09:00" },
  tue: { close: "17:00", open: "09:00" },
  wed: { close: "17:00", open: "09:00" },
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// The hours column holds the week as JSON. Anything else reads as no hours.
export function parseWeekHours(text: string): WeekHours {
  if (!text.trim()) {
    return STARTER_WEEK;
  }
  try {
    const value = JSON.parse(text) as Record<string, DayHours | undefined>;
    const week = {} as WeekHours;
    for (const [key] of WEEK_DAYS) {
      const day = value[key];
      week[key] =
        day && TIME.test(day.open) && TIME.test(day.close)
          ? { close: day.close, open: day.open }
          : null;
    }
    return week;
  } catch {
    return STARTER_WEEK;
  }
}

export function serializeWeekHours(week: WeekHours): string {
  return JSON.stringify(week);
}

export function formatClock(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  const period = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${period}`;
}

// One line per day, for the prompt. Empty when no hours are set.
export function describeWeekHours(text: string): string[] {
  if (!text.trim()) {
    return [];
  }
  const week = parseWeekHours(text);
  return WEEK_DAYS.map(([key, label]) => {
    const day = week[key];
    return day
      ? `${label} ${formatClock(day.open)} to ${formatClock(day.close)}`
      : `${label} closed`;
  });
}
