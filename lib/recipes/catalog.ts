import {
  BUSINESS_CATEGORIES,
  BUSINESS_RECIPES,
} from "@/lib/recipes/catalog-business";
import {
  BUSINESS2_CATEGORIES,
  BUSINESS2_RECIPES,
} from "@/lib/recipes/catalog-business-2";
import {
  BUSINESS3_CATEGORIES,
  BUSINESS3_RECIPES,
} from "@/lib/recipes/catalog-business-3";
import {
  BUSINESS4_CATEGORIES,
  BUSINESS4_RECIPES,
} from "@/lib/recipes/catalog-business-4";
import {
  BUSINESS5_CATEGORIES,
  BUSINESS5_RECIPES,
} from "@/lib/recipes/catalog-business-5";
import {
  BUSINESS6_CATEGORIES,
  BUSINESS6_RECIPES,
} from "@/lib/recipes/catalog-business-6";
import { EXTRA_CATEGORIES, EXTRA_RECIPES } from "@/lib/recipes/catalog-extra";
import {
  INDUSTRY_CATEGORIES,
  INDUSTRY_RECIPES,
} from "@/lib/recipes/catalog-industry";
import { MORE_CATEGORIES, MORE_RECIPES } from "@/lib/recipes/catalog-more";
import { OWNER_CATEGORIES, OWNER_RECIPES } from "@/lib/recipes/catalog-owner";
import {
  SERVICE_CATEGORIES,
  SERVICE_RECIPES,
} from "@/lib/recipes/catalog-service";

// Recipes: finished workflows the agent runs end to end. Each one is a well-written prompt, built
// from its steps, that is sent to the agent when the owner runs it. Toolkit slugs are Composio's,
// used to show each app's own logo.

export type RecipeToolkit = { name: string; slug: string };

export type RecipeCategory = { id: string; label: string };

export type Recipe = {
  category: string;
  id: string;
  steps: string[];
  summary: string;
  title: string;
  toolkits: RecipeToolkit[];
  // Business-grade fields. Optional so the earlier recipes stay valid; the industry recipes
  // carry all of them, and the tests enforce that.
  // What starts the recipe, and how often it runs.
  trigger?: string;
  // The number the owner should watch to know the recipe is working.
  kpi?: string;
  // Each outbound message, payment or change to a record that needs a person's sign-off first.
  approval?: string;
  // What happens when a step fails or an answer is missing.
  escalation?: string;
};

const CORE_CATEGORIES: RecipeCategory[] = [
  { id: "marketing", label: "Marketing & growth" },
  { id: "engineering", label: "Engineering" },
  { id: "finance", label: "Finance & ops" },
  { id: "hr", label: "HR & recruiting" },
  { id: "office", label: "Office & productivity" },
  { id: "it", label: "IT & security" },
  { id: "sales", label: "Sales & customers" },
];

const GA: RecipeToolkit = { name: "Google Analytics", slug: "googleanalytics" };
const PH: RecipeToolkit = { name: "PostHog", slug: "posthog" };
const NOTION: RecipeToolkit = { name: "Notion", slug: "notion" };
const GMAIL: RecipeToolkit = { name: "Gmail", slug: "gmail" };
const SHEETS: RecipeToolkit = { name: "Google Sheets", slug: "googlesheets" };
const DRIVE: RecipeToolkit = { name: "Google Drive", slug: "googledrive" };
const CAL: RecipeToolkit = { name: "Google Calendar", slug: "googlecalendar" };
const SLACK: RecipeToolkit = { name: "Slack", slug: "slack" };
const GITHUB: RecipeToolkit = { name: "GitHub", slug: "github" };
const LINEAR: RecipeToolkit = { name: "Linear", slug: "linear" };
const FIGMA: RecipeToolkit = { name: "Figma", slug: "figma" };
const LINKEDIN: RecipeToolkit = { name: "LinkedIn", slug: "linkedin" };
const TYPEFULLY: RecipeToolkit = { name: "Typefully", slug: "typefully" };
const MAILCHIMP: RecipeToolkit = { name: "Mailchimp", slug: "mailchimp" };
const HUBSPOT: RecipeToolkit = { name: "HubSpot", slug: "hubspot" };
const AHREFS: RecipeToolkit = { name: "Ahrefs", slug: "ahrefs" };
const STRIPE: RecipeToolkit = { name: "Stripe", slug: "stripe" };
const XERO: RecipeToolkit = { name: "Xero", slug: "xero" };
const PAGERDUTY: RecipeToolkit = { name: "PagerDuty", slug: "pagerduty" };
const DATADOG: RecipeToolkit = { name: "Datadog", slug: "datadog" };
const INTERCOM: RecipeToolkit = { name: "Intercom", slug: "intercom" };
const JIRA: RecipeToolkit = { name: "Jira", slug: "jira" };
const CONFLUENCE: RecipeToolkit = { name: "Confluence", slug: "confluence" };
const CALENDLY: RecipeToolkit = { name: "Calendly", slug: "calendly" };
const SALESFORCE: RecipeToolkit = { name: "Salesforce", slug: "salesforce" };
const GRANOLA: RecipeToolkit = { name: "Granola", slug: "granola_mcp" };
const INSTAGRAM: RecipeToolkit = { name: "Instagram", slug: "instagram" };
const FACEBOOK: RecipeToolkit = { name: "Facebook", slug: "facebook" };

const CORE_RECIPES: Recipe[] = [
  // Marketing & growth
  {
    category: "marketing",
    id: "weekly-funnel-digest",
    steps: [
      "Pull last week's sessions, signups and top pages from Google Analytics",
      "Query the signup to activated funnel in PostHog, with week-over-week changes",
      "Find the biggest mover, up or down, and the step that caused it",
      "Write a short narrative: what happened, why we think so, and what to try next",
      "Append the digest to the Growth Notion page",
    ],
    summary:
      "A one-page funnel narrative for last week, written on your Growth page.",
    title: "Weekly funnel digest into Notion",
    toolkits: [GA, PH, NOTION],
  },
  {
    category: "marketing",
    id: "blog-email-drip",
    steps: [
      "Read the blog post and pull its key points",
      "Draft a three-email nurture sequence with subject lines and calls to action",
      "Find the Product Qualified segment in HubSpot",
      "Create the sequence in Mailchimp, targeted at that segment",
      "Return the sequence for review, with the send schedule",
    ],
    summary:
      "Turns a blog post into a three-email nurture, aimed at your product-qualified leads.",
    title: "Blog post to email drip",
    toolkits: [HUBSPOT, MAILCHIMP],
  },
  {
    category: "marketing",
    id: "launch-social-week",
    steps: [
      "Read the launch narrative from the Notion doc",
      "Pick five tweet angles and three LinkedIn angles: teardown, quote, pain point",
      "Draft Typefully threads, with hooks, bullets and a close",
      "Draft LinkedIn posts in your voice, each about 900 characters with a hook line",
      "Schedule them Monday to Friday at 10am, staggered so no two fire in the same hour",
    ],
    summary:
      "A week of launch posts across threads and LinkedIn, scheduled and staggered.",
    title: "Schedule a week of launch social",
    toolkits: [NOTION, TYPEFULLY, LINKEDIN],
  },
  {
    category: "marketing",
    id: "launch-day-channels",
    steps: [
      "Upload the launch video to YouTube with the custom thumbnail",
      "Set the YouTube title, description and cards",
      "Draft a Typefully thread with a hook, a short summary and a call to action",
      "Draft a LinkedIn post in the teardown voice",
      "Schedule all three with the launch-day stagger",
    ],
    summary:
      "Launch day across YouTube, Typefully and LinkedIn, scheduled in one pass.",
    title: "Schedule launch day across channels",
    toolkits: [{ name: "YouTube", slug: "youtube" }, TYPEFULLY, LINKEDIN],
  },
  {
    category: "marketing",
    id: "seo-regression-digest",
    steps: [
      "Load the top 20 pages and their positions in Ahrefs",
      "Compare this week's positions with last week's",
      "Flag any page that dropped more than three positions",
      "Post the list to the #marketing Slack channel, with the page and the change",
    ],
    summary:
      "Flags the top pages that slipped in search this week, and posts them to #marketing.",
    title: "SEO regression digest",
    toolkits: [AHREFS, SLACK],
  },
  {
    category: "marketing",
    id: "branded-social-graphics",
    steps: [
      "Read the content calendar for the date range",
      "For each pending row, find the base asset in Drive",
      "Compose a 1080 by 1080 branded graphic, with the caption, brand fonts, palette and logo",
      "Upload the graphic to Drive, then publish to Facebook and Instagram with the caption",
      "Update each calendar row to posted, with the live link",
    ],
    summary:
      "Renders branded graphics from your calendar, publishes them, and marks the rows posted.",
    title: "Branded social graphics from Drive and a Sheet calendar",
    toolkits: [SHEETS, DRIVE, FACEBOOK, INSTAGRAM],
  },
  {
    category: "marketing",
    id: "campaign-performance-sheet",
    steps: [
      "Pull last week's spend, clicks and conversions for each campaign from Google Analytics",
      "Write one row per campaign into the Campaign Performance sheet",
      "Add cost per conversion, and a status column that flags anything over target",
      "Return the sheet link, with the three best and three worst campaigns",
    ],
    summary:
      "A weekly campaign table in Sheets, with cost per conversion and flags for anything over target.",
    title: "Weekly campaign performance sheet",
    toolkits: [GA, SHEETS],
  },

  // Engineering
  {
    category: "engineering",
    id: "figma-flow-spec",
    steps: [
      "Read the screens in the Figma flow you point to",
      "Write a one-page spec in Notion: screens, states, and edge cases",
      "For each new screen, create a Linear ticket, assigned and linked to the spec",
      "Return the spec link and the ticket list, ready for planning",
    ],
    summary:
      "Reads a Figma flow, writes the spec in Notion, and files a Linear ticket per new screen.",
    title: "Turn a Figma flow into a spec and tickets",
    toolkits: [FIGMA, NOTION, LINEAR],
  },
  {
    category: "engineering",
    id: "sprint-closeout",
    steps: [
      "Pull the shipped items from Linear for this sprint",
      "Pull the merged pull requests from GitHub for the same dates",
      "Write a closeout in Notion: what shipped, carryover, and the wins worth sharing",
      "Return the closeout link before the retro",
    ],
    summary:
      "A sprint closeout written from merged PRs and shipped tickets, ready before retro.",
    title: "Sprint closeout notes",
    toolkits: [LINEAR, GITHUB, NOTION],
  },
  {
    category: "engineering",
    id: "incident-investigation",
    steps: [
      "Read the affected Datadog dashboard and each widget's metric query",
      "Run those queries over the investigation window and flag anomalies",
      "Search error logs, group them by signature, and list the top five",
      "Rank the slowest traces, and pull customer complaints for the same window from Intercom",
      "Write a one-page incident brief, and draft the customer update for Slack",
    ],
    summary:
      "Walks a dashboard, the logs and the traces, and writes the incident brief and customer update.",
    title: "Full-stack incident investigation",
    toolkits: [DATADOG, INTERCOM, GITHUB, SLACK],
  },
  {
    category: "engineering",
    id: "pagerduty-triage",
    steps: [
      "Acknowledge the PagerDuty alert",
      "Pull the Datadog dashboard for the affected service",
      "Line up the metric spike with recent traffic and deploys",
      "Start a war-room thread in #incidents, with the first hypothesis and a runbook step",
    ],
    summary:
      "Acknowledges the alert, reads the dashboard, and opens the war room with a first hypothesis.",
    title: "Triage a PagerDuty alert",
    toolkits: [PAGERDUTY, DATADOG, SLACK],
  },
  {
    category: "engineering",
    id: "sprint-planning-brief",
    steps: [
      "Pull the Linear backlog, ranked by priority",
      "Pull last week's PostHog funnel and note what moved",
      "Recommend what to push to the product owner, with the reasons",
      "Write a one-page planning brief in Notion before planning starts",
    ],
    summary:
      "A planning brief built from the backlog and last week's funnel, before planning starts.",
    title: "Draft tomorrow's sprint planning brief",
    toolkits: [LINEAR, PH, NOTION],
  },
  {
    category: "engineering",
    id: "release-notes",
    steps: [
      "List the pull requests merged since the last release tag",
      "Group them by area, and skip dependency bumps",
      "Write the release notes in plain language, with the PR links",
      "Save the notes in Notion, under the release",
    ],
    summary:
      "Release notes written from merged PRs, grouped by area, and saved under the release.",
    title: "Release notes from merged PRs",
    toolkits: [GITHUB, NOTION],
  },

  // Finance & ops
  {
    category: "finance",
    id: "expense-categorize",
    steps: [
      "List last week's Brex transactions",
      "Give each one a GL code, based on the merchant and the amount",
      "Append them to the Expense Ledger sheet, with a column for anything unclear",
      "Return the count, and the items that need a decision",
    ],
    summary:
      "Codes last week's card spend and appends it to the Expense Ledger, with unclear items flagged.",
    title: "Categorize last week's expenses",
    toolkits: [{ name: "Brex", slug: "brex" }, SHEETS],
  },
  {
    category: "finance",
    id: "reconcile-payouts",
    steps: [
      "Pull this week's Stripe payouts",
      "Match each payout to the Xero bank transactions",
      "List every variance over $50, with the amount and the likely cause",
      "Post the variances to #finance in Slack",
    ],
    summary:
      "Matches Stripe payouts to Xero, and posts any variance over $50 to #finance.",
    title: "Reconcile this week's Stripe payouts",
    toolkits: [STRIPE, XERO, SLACK],
  },
  {
    category: "finance",
    id: "approve-po",
    steps: [
      "Read the purchase order",
      "Check it against the spending policy, and note any rule it breaks",
      "Route it to the right approver, with a one-paragraph summary",
      "Wait for the decision, then record it on the PO",
    ],
    summary:
      "Checks a purchase order against policy, and routes it to the right approver with a summary.",
    title: "Review a PO and route for approval",
    toolkits: [{ name: "Ramp", slug: "ramp" }, SLACK, GMAIL],
  },
  {
    category: "finance",
    id: "monthly-close-memo",
    steps: [
      "Pull the month's revenue and operating expenses from Xero",
      "Work out the OpEx variance against plan and the runway",
      "Draft the close memo in Notion: revenue, OpEx variance, and runway",
      "Return the memo link, with the three numbers the owner should check",
    ],
    summary:
      "Drafts the monthly close memo in Notion: revenue, OpEx variance and runway.",
    title: "Draft the monthly close memo",
    toolkits: [XERO, NOTION],
  },
  {
    category: "finance",
    id: "finance-tracker",
    steps: [
      "Create the workbook, named for the year",
      "Add Income, Expenses, Goals, Portfolio and Dashboard tabs, with headers and starter rows",
      "Build the Dashboard formulas: monthly totals, goal progress, and runway",
      "Add conditional formatting: green for income, red for overdrawn categories",
      "Return the spreadsheet link",
    ],
    summary:
      "A multi-tab finance workbook with formulas, goals and a dashboard, built from scratch.",
    title: "Multi-tab finance tracker",
    toolkits: [SHEETS],
  },
  {
    category: "finance",
    id: "invoice-chase",
    steps: [
      "List the open invoices in Xero that are past due",
      "Group them by customer, with the amount and days overdue",
      "Draft a polite reminder for each customer, matched to how late they are",
      "Return the drafts for approval before anything is sent",
    ],
    summary:
      "Finds the past-due invoices and drafts a reminder for each customer, for your approval.",
    title: "Chase overdue invoices",
    toolkits: [XERO, GMAIL],
  },

  // HR & recruiting
  {
    category: "hr",
    id: "job-hunt",
    steps: [
      "Search for roles that match your keywords and locations",
      "Dedupe by company and title, then rank by recency and keyword match",
      "For the top roles, find the recruiter on LinkedIn",
      "Draft a personal outreach message per recruiter, under 150 words",
      "Save each draft to a Drive folder by company, and return a ranked list",
    ],
    summary:
      "Finds matching roles, ranks them, and drafts a personal message for each recruiter.",
    title: "Roles, recruiters and outreach",
    toolkits: [LINKEDIN, GMAIL, DRIVE],
  },
  {
    category: "hr",
    id: "interview-panel",
    steps: [
      "Find the slots that are free across the four interviewer calendars",
      "Match the candidate's window from Calendly or their email",
      "Create the calendar events, with the video link and the job context",
      "Email the candidate the full schedule and interviewer one-pagers",
      "Put a debrief slot on the hiring team's calendar",
    ],
    summary:
      "Books a four-person panel across calendars, and sends the candidate the full schedule.",
    title: "Schedule a four-person interview panel",
    toolkits: [CAL, GMAIL, CALENDLY],
  },
  {
    category: "hr",
    id: "candidate-scorecards",
    steps: [
      "Read the interview notes for the candidate from Drive",
      "Summarize each interviewer's view, with strengths and concerns",
      "Write one scorecard in Sheets, with a column per competency",
      "Return the scorecard and the recommendation, without deciding it",
    ],
    summary:
      "Turns interview notes into one scorecard per candidate, with the recommendation left to you.",
    title: "Candidate scorecard summary",
    toolkits: [DRIVE, SHEETS],
  },
  {
    category: "hr",
    id: "onboarding-checklist",
    steps: [
      "Read the new hire's start date and role from the offer details",
      "Build the onboarding checklist in Notion, with owners and due dates",
      "Create their calendar events for the first week",
      "Post a welcome note to the team channel in Slack",
    ],
    summary:
      "Builds the new hire's first-week checklist, calendar and welcome note.",
    title: "Onboarding checklist",
    toolkits: [NOTION, CAL, SLACK],
  },
  {
    category: "hr",
    id: "time-off-calendar",
    steps: [
      "Read the approved time-off requests from the sheet",
      "Create an all-day calendar event for each request",
      "Flag any overlap where two people in the same team are out together",
      "Return the list of overlaps for review",
    ],
    summary:
      "Puts approved time off on the team calendar, and flags overlaps within a team.",
    title: "Time-off calendar sync",
    toolkits: [SHEETS, CAL],
  },
  {
    category: "hr",
    id: "hiring-pipeline-report",
    steps: [
      "Count candidates in each stage of the hiring pipeline sheet",
      "Work out the average days in each stage",
      "Flag any candidate who has been waiting longer than a week",
      "Return the report, with the stage counts and the flagged names",
    ],
    summary:
      "A weekly hiring pipeline report: stage counts, days in each stage, and who has waited too long.",
    title: "Hiring pipeline report",
    toolkits: [SHEETS],
  },
  {
    category: "hr",
    id: "team-pulse",
    steps: [
      "Read the replies to this week's pulse question in the team channel",
      "Summarize the main themes, and count the replies",
      "Write a short summary, without naming anyone",
      "Post it to the leadership channel for your review first",
    ],
    summary:
      "Summarizes the team's pulse replies into themes, without names, for your review.",
    title: "Weekly team pulse summary",
    toolkits: [SLACK],
  },

  // Office & productivity
  {
    category: "office",
    id: "triage-inbox",
    steps: [
      "List all unread messages",
      "Classify each one: action, FYI, receipts or newsletter",
      "Apply the labels, and archive the newsletters and receipts",
      "Draft replies for the top few that need action",
      "Return a recap: the count per label, drafts created, and items archived",
    ],
    summary:
      "Labels your unread mail, archives the noise, and drafts replies for what needs action.",
    title: "Triage your inbox",
    toolkits: [GMAIL, DRIVE],
  },
  {
    category: "office",
    id: "summarize-unread",
    steps: [
      "List the unread messages in the window",
      "Read the top 20 by recency, and group them by thread",
      "For each thread, write a one-sentence summary, and mark whether it needs a reply",
      "Show a table, with the items that need a reply listed first",
    ],
    summary:
      "A table of today's unread mail, with the messages that need a reply at the top.",
    title: "Summarize today's unread emails",
    toolkits: [GMAIL],
  },
  {
    category: "office",
    id: "morning-brief",
    steps: [
      "Pull today's calendar events",
      "Pull unread mail from the last 24 hours, and read the top ten",
      "List the open pull requests waiting for your review",
      "List the overdue Notion tasks, with their due dates",
      "Write a one-screen brief, and deliver it inline",
    ],
    summary:
      "One screen with today's meetings, mail that needs you, PRs and overdue tasks.",
    title: "Daily morning brief",
    toolkits: [CAL, GMAIL, GITHUB, NOTION],
  },
  {
    category: "office",
    id: "meeting-prep",
    steps: [
      "List the upcoming meetings, and the external attendees",
      "For each attendee, pull their latest email thread and its summary",
      "Find open Jira tickets, and recent Slack messages, with each attendee",
      "Pull any Confluence page the meeting refers to",
      "Write a one-page prep sheet for each meeting, and send it to you before the call",
    ],
    summary:
      "A one-page prep for every external meeting: the last thread, open tickets and recent context.",
    title: "Meeting prep before every call",
    toolkits: [CAL, GMAIL, SLACK, JIRA, CONFLUENCE],
  },
  {
    category: "office",
    id: "email-to-task",
    steps: [
      "Read the email you forward, and find the task and any deadline",
      "Create a Notion task with a clear title, the deadline and the owner",
      "Set the properties, and link back to the email",
      "Return the task link",
    ],
    summary:
      "Turns a forwarded email into a titled Notion task with the deadline set.",
    title: "Turn an email into a Notion task",
    toolkits: [GMAIL, NOTION],
  },
  {
    category: "office",
    id: "granola-sync",
    steps: [
      "List the recent Granola meetings",
      "Pull the Notion rows, and skip any meeting already there by its ID",
      "For each new meeting, fetch the details",
      "Map each field to a Notion property: title, attendees, date, summary, transcript and ID",
      "Return how many rows were created, and how many were skipped",
    ],
    summary:
      "Every new Granola meeting lands as one deduplicated row in your Notion database.",
    title: "Sync Granola meetings into Notion",
    toolkits: [GRANOLA, NOTION],
  },
  {
    category: "office",
    id: "weekly-calendar-review",
    steps: [
      "List the meetings for the coming week",
      "Work out the total hours in meetings, and the largest free block",
      "Flag any meeting with no agenda or no attendees named",
      "Return the review, with the meetings to decline or shorten",
    ],
    summary:
      "Sees the week ahead: meeting hours, free blocks, and meetings with no agenda.",
    title: "Weekly calendar review",
    toolkits: [CAL],
  },

  // IT & security
  {
    category: "it",
    id: "offboarding-access",
    steps: [
      "Find every account the departing person has: Gmail, Drive, GitHub, Slack and Notion",
      "List what each account can access, and any shared items they own",
      "Propose the removals, and the transfers of ownership",
      "Wait for your approval before removing anything, then remove and report",
    ],
    summary:
      "Lists everything a leaver can reach, and removes it only once you approve.",
    title: "Offboarding access review",
    toolkits: [GMAIL, DRIVE, GITHUB, SLACK, NOTION],
  },
  {
    category: "it",
    id: "github-2fa-audit",
    steps: [
      "List every member of the GitHub organization",
      "Check each member's two-factor status",
      "List the members without two-factor, and their role",
      "Return the audit, with the members to contact first",
    ],
    summary:
      "Finds the GitHub members without two-factor authentication, and who to contact first.",
    title: "GitHub two-factor audit",
    toolkits: [GITHUB],
  },
  {
    category: "it",
    id: "phishing-report",
    steps: [
      "List messages reported as phishing or flagged as suspicious in the last week",
      "Group them by sender and by the link or attachment they carried",
      "Note any that reached more than one person",
      "Return the report, with the senders to block",
    ],
    summary:
      "A weekly phishing report: the senders, the links, and any that reached more than one person.",
    title: "Weekly phishing report",
    toolkits: [GMAIL],
  },
  {
    category: "it",
    id: "suspicious-login-triage",
    steps: [
      "Read the suspicious sign-in alerts from Gmail",
      "Check each one against the owner's usual locations and devices",
      "Post a summary for the owner in Slack, with the ones that look real first",
      "Do not change any account. Wait for the owner to decide",
    ],
    summary:
      "Sorts the suspicious sign-in alerts, puts the likely real ones first, and changes nothing.",
    title: "Triage suspicious sign-ins",
    toolkits: [GMAIL, SLACK],
  },
  {
    category: "it",
    id: "secrets-rotation",
    steps: [
      "List the secrets and keys recorded in the Notion security register",
      "Find those older than 90 days",
      "Write a rotation checklist, with the owner of each secret",
      "Return the checklist. Rotate nothing until you approve it",
    ],
    summary:
      "Finds the secrets older than 90 days, and writes the rotation checklist for you to approve.",
    title: "Secrets rotation checklist",
    toolkits: [NOTION, GITHUB],
  },
  {
    category: "it",
    id: "vendor-security-review",
    steps: [
      "Read the vendor's security questionnaire from Drive",
      "Answer each question from the company's security policy in Notion",
      "Mark the answers that need the owner's input",
      "Return the completed questionnaire in Drive, with the open questions",
    ],
    summary:
      "Drafts a vendor's security questionnaire from your policy, and marks what only you can answer.",
    title: "Vendor security questionnaire",
    toolkits: [DRIVE, NOTION],
  },
  {
    category: "it",
    id: "license-audit",
    steps: [
      "List the software licenses in the sheet, with their renewal dates",
      "Match them against the people who use them in Slack and Google Workspace",
      "Flag licenses with no active user, and renewals in the next 30 days",
      "Return the audit, with the licenses to cancel",
    ],
    summary:
      "Flags unused software licenses and renewals due in the next 30 days.",
    title: "Software license audit",
    toolkits: [SHEETS, SLACK],
  },

  // Sales & customers
  {
    category: "sales",
    id: "followup-with-context",
    steps: [
      "Read the last five emails in the thread",
      "Pull the Salesforce opportunity: stage, owner, activities and next step",
      "Find the open question, the last objection and the ask",
      "Draft a four-sentence reply with one concrete next step, and leave it in Drafts for you",
    ],
    summary:
      "A follow-up drafted from the thread and the opportunity, left in Drafts for you to send.",
    title: "Follow-up with opportunity context",
    toolkits: [SALESFORCE, GMAIL],
  },
  {
    category: "sales",
    id: "support-digest",
    steps: [
      "List the support conversations from the last week in Intercom",
      "Group them by topic, and count each one",
      "Note the three topics that grew most",
      "Post the digest to the support channel in Slack",
    ],
    summary:
      "A weekly support digest: the top topics, what grew, posted to the support channel.",
    title: "Support conversation digest",
    toolkits: [INTERCOM, SLACK],
  },
  {
    category: "sales",
    id: "churn-risk",
    steps: [
      "Read the customer list with usage and last-contact date from the sheet",
      "Flag customers with falling usage or no contact in 30 days",
      "Pull their open support issues from Intercom",
      "Return the flagged list, with the reason for each",
    ],
    summary:
      "Flags customers whose usage is falling or who have not been contacted in 30 days.",
    title: "Churn risk flags",
    toolkits: [SHEETS, INTERCOM],
  },
  {
    category: "sales",
    id: "renewal-reminders",
    steps: [
      "Read the contracts that renew in the next 60 days from the sheet",
      "Create a calendar reminder 30 and 14 days before each renewal",
      "Draft a renewal email for each, for your review",
      "Return the list of reminders and drafts",
    ],
    summary:
      "Sets reminders ahead of each renewal, and drafts the renewal email for your review.",
    title: "Renewal reminders",
    toolkits: [SHEETS, CAL, GMAIL],
  },
  {
    category: "sales",
    id: "demo-prep",
    steps: [
      "Read the calendar invite for the demo, and its attendees",
      "Pull the attendees' company and role from LinkedIn",
      "Find the last conversation with them in Salesforce",
      "Write a one-page demo brief in Notion",
    ],
    summary:
      "A one-page brief before each demo: who is attending, what they care about, and the last conversation.",
    title: "Demo prep brief",
    toolkits: [CAL, LINKEDIN, SALESFORCE, NOTION],
  },
  {
    category: "sales",
    id: "lead-enrichment",
    steps: [
      "Read the new leads from the sheet",
      "Look up each company and its size, and add them to the row",
      "Score each lead against the ideal customer profile",
      "Create the HubSpot contacts for the leads above the threshold",
    ],
    summary:
      "Adds company detail to new leads, scores them, and creates the strong ones in HubSpot.",
    title: "Enrich and score new leads",
    toolkits: [SHEETS, HUBSPOT],
  },
  {
    category: "sales",
    id: "meeting-to-crm",
    steps: [
      "Read the notes from the meeting that just ended",
      "Pull the account and contacts from Salesforce",
      "Write the meeting summary and the next steps as Salesforce activities",
      "Return the activity, with the next steps listed",
    ],
    summary:
      "Logs a meeting's summary and next steps as Salesforce activities, straight after the call.",
    title: "Log a meeting to the CRM",
    toolkits: [SALESFORCE, GRANOLA],
  },
  {
    category: "engineering",
    id: "review-queue",
    steps: [
      "List the open pull requests that are waiting for review",
      "Note each one's size, its age and who was asked to review it",
      "Flag any open for more than three days, and any that touch the payments code",
      "Return the queue, oldest and riskiest first",
    ],
    summary:
      "The review queue, oldest and riskiest first, so nothing waits too long.",
    title: "Code review queue",
    toolkits: [GITHUB, SLACK],
  },
  {
    category: "finance",
    id: "cash-runway",
    steps: [
      "Pull the current bank balance and the last three months of spending from Xero",
      "Work out the monthly burn, and the runway in months",
      "Add a row to the Cash Runway sheet, with a note on any change",
      "Return the runway and the change since last month",
    ],
    summary:
      "Updates the cash runway sheet each month, with the burn and the change since last time.",
    title: "Monthly cash runway update",
    toolkits: [XERO, SHEETS],
  },
];

// The full catalogue: the core recipes first, then the additional ones.
// Later entries replace earlier ones with the same id, so the owner's batch can update a recipe.
function withLatestById<T extends { id: string }>(items: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of items) {
    byId.delete(item.id);
    byId.set(item.id, item);
  }
  return [...byId.values()];
}

export const RECIPE_CATEGORIES: RecipeCategory[] = withLatestById([
  ...CORE_CATEGORIES,
  ...MORE_CATEGORIES,
  ...EXTRA_CATEGORIES,
  ...INDUSTRY_CATEGORIES,
  ...SERVICE_CATEGORIES,
  ...OWNER_CATEGORIES,
  ...BUSINESS_CATEGORIES,
  ...BUSINESS2_CATEGORIES,
  ...BUSINESS3_CATEGORIES,
  ...BUSINESS4_CATEGORIES,
  ...BUSINESS5_CATEGORIES,
  ...BUSINESS6_CATEGORIES,
]);
export const RECIPES: Recipe[] = withLatestById([
  ...CORE_RECIPES,
  ...MORE_RECIPES,
  ...EXTRA_RECIPES,
  ...INDUSTRY_RECIPES,
  ...SERVICE_RECIPES,
  ...OWNER_RECIPES,
  ...BUSINESS_RECIPES,
  ...BUSINESS2_RECIPES,
  ...BUSINESS3_RECIPES,
  ...BUSINESS4_RECIPES,
  ...BUSINESS5_RECIPES,
  ...BUSINESS6_RECIPES,
]);
