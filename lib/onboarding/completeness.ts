// What a business needs before Yed can work for it well. Pure, so the setup
// dialog and the server check the same rules.
import { parseWeekHours } from "@/lib/voice/business";

export type SetupAnswers = {
  currency: string;
  description: string;
  hours: string;
  industry: string;
  name: string;
  timeZone: string;
};

// The required answers, in the order the setup form asks for them.
const REQUIRED_SETUP: [keyof SetupAnswers, string][] = [
  ["name", "Business name"],
  ["industry", "Industry"],
  ["currency", "Currency"],
  ["description", "What the business does"],
  ["hours", "Working hours"],
  ["timeZone", "Time zone"],
];

// Hours count only when at least one day is open. An empty value is missing,
// even though the hours step saves a default week.
function hasOpenDay(hours: string): boolean {
  if (!hours.trim()) {
    return false;
  }
  const week = parseWeekHours(hours);
  return Object.values(week).some((day) => day !== null);
}

// Labels of the required answers that are still empty, in form order.
export function missingSetup(answers: SetupAnswers): string[] {
  return REQUIRED_SETUP.filter(([key]) => {
    const filled =
      key === "hours" ? hasOpenDay(answers.hours) : answers[key].trim() !== "";
    return !filled;
  }).map(([, label]) => label);
}

// Title of the note that lists the required facts a skipped setup left out. Yed reads it later and asks.
export const SETUP_REMINDER_TITLE = "Setup still needed";

// The note for the required facts a skipped setup left empty, or null when nothing is missing.
export function setupReminder(missing: string[]): string | null {
  if (missing.length === 0) {
    return null;
  }
  return `The owner skipped setup. These required facts are still missing: ${missing.join(", ")}. Ask for them with askQuestionnaire, offering choices where that fits, when it suits the conversation. Save each answer to the business settings.`;
}
