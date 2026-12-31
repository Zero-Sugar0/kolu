import { generateDummyPassword } from "./db/utils";

export const isProductionEnvironment = process.env.NODE_ENV === "production";
export const isDevelopmentEnvironment = process.env.NODE_ENV === "development";
export const isTestEnvironment = Boolean(
  process.env.PLAYWRIGHT_TEST_BASE_URL ||
    process.env.PLAYWRIGHT ||
    process.env.CI_PLAYWRIGHT
);

// Postgres uses the same pattern in admin filters. Keep both in sync.
export const guestEmailSqlPattern =
  "^guest-(?:[0-9]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9]+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$";

export const guestRegex =
  /^guest-(?:[0-9]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9]+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export const DUMMY_PASSWORD = generateDummyPassword();

// Bot protection. Change these constants to raise or lower the caps.
export const GUEST_CREATE_PER_IP_PER_HOUR = 3;
export const GUEST_CHAT_MESSAGES_PER_IP_PER_DAY = 20;
export const STALE_GUEST_IDLE_DAYS = 7;
export const STALE_GUEST_CLEANUP_BATCH = 50;
export const STALE_GUEST_CLEANUP_MAX_BATCHES = 40;

// Starting points that show what the agent can do with the owner's connected apps.
export const suggestions = [
  "Go through my unread emails, check tomorrow's calendar for clashes, and summarize my Notion priorities for this week. Tell me what needs my attention.",
  "Start a mission to follow up with clients who have not replied this week",
  "Turn my unread emails into a to-do list in Notion",
  "Draft a follow-up email to the client from my last meeting and send it once I approve",
  "Book a 30-minute slot with a client next week that fits my calendar",
];
