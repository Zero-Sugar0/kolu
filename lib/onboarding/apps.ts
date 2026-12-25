// The app sections the setup dialog offers, and the apps in them. The dialog and the server both read this,
// so the list cannot drift apart. Up to eight apps per section; each is skippable.
export type OnboardingAppChoice = { name: string; slug: string };
export type OnboardingAppSection = {
  apps: OnboardingAppChoice[];
  description: string;
  step: "apps-social" | "apps-communication" | "apps-work" | "apps-services";
  title: string;
};

export const ONBOARDING_APP_SECTIONS: OnboardingAppSection[] = [
  {
    apps: [
      { name: "LinkedIn", slug: "linkedin" },
      { name: "Instagram", slug: "instagram" },
      { name: "X", slug: "twitter" },
      { name: "Facebook", slug: "facebook" },
      { name: "TikTok", slug: "tiktok" },
    ],
    description:
      "Let Yed manage your social accounts for you. Connect three to five to start.",
    step: "apps-social",
    title: "Social accounts",
  },
  {
    apps: [
      { name: "Gmail", slug: "gmail" },
      { name: "Slack", slug: "slack" },
      { name: "Google Calendar", slug: "googlecalendar" },
      { name: "Outlook", slug: "outlook" },
      { name: "Microsoft Teams", slug: "microsoft_teams" },
    ],
    description: "Let Yed read and reply to your email, chat and calendar.",
    step: "apps-communication",
    title: "Email, chat and calendar",
  },
  {
    apps: [
      { name: "Notion", slug: "notion" },
      { name: "Asana", slug: "asana" },
      { name: "Trello", slug: "trello" },
      { name: "ClickUp", slug: "clickup" },
      { name: "Google Sheets", slug: "googlesheets" },
    ],
    description: "Keep tasks, notes and sheets in step with the work.",
    step: "apps-work",
    title: "Work tools",
  },
  {
    apps: [
      { name: "Stripe", slug: "stripe" },
      { name: "QuickBooks", slug: "quickbooks" },
      { name: "Xero", slug: "xero" },
      { name: "Ramp", slug: "ramp" },
      { name: "Deel", slug: "deel" },
      { name: "HubSpot", slug: "hubspot" },
      { name: "Salesforce", slug: "salesforce" },
      { name: "Zendesk", slug: "zendesk" },
    ],
    description:
      "Connect the money, people and customer tools your business runs on.",
    step: "apps-services",
    title: "Business services",
  },
];

// Every app slug the setup offers, in order, with no repeats.
export const ONBOARDING_APP_SLUGS: string[] = [
  ...new Set(
    ONBOARDING_APP_SECTIONS.flatMap((section) =>
      section.apps.map((app) => app.slug)
    )
  ),
];
