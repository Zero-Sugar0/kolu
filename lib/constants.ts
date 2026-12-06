import { generateDummyPassword } from "./db/utils";

export const isProductionEnvironment = process.env.NODE_ENV === "production";
export const isDevelopmentEnvironment = process.env.NODE_ENV === "development";
export const isTestEnvironment = Boolean(
  process.env.PLAYWRIGHT_TEST_BASE_URL ||
    process.env.PLAYWRIGHT ||
    process.env.CI_PLAYWRIGHT
);

export const guestRegex = /^guest-\d+$/;

export const DUMMY_PASSWORD = generateDummyPassword();

// Starting points that show what the agent can do with the owner's connected apps.
export const suggestions = [
  "Read my unread emails and draft replies to the ones that need an answer",
  "Check my calendar for tomorrow and point out anything that clashes",
  "Summarize my Notion page for this week's priorities",
  "Start a mission to follow up with clients who have not replied this week",
];
