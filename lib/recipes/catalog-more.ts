// More recipes, and four more categories. Each combines several apps (four to seven) across several
// steps. App slugs are Composio's; the ones confirmed in Composio's catalogue are used throughout.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });

const GMAIL = app("Gmail", "gmail");
const SHEETS = app("Google Sheets", "googlesheets");
const DOCS = app("Google Docs", "googledocs");
const DRIVE = app("Google Drive", "googledrive");
const CAL = app("Google Calendar", "googlecalendar");
const TASKS = app("Google Tasks", "googletasks");
const NOTION = app("Notion", "notion");
const SLACK = app("Slack", "slack");
const GITHUB = app("GitHub", "github");
const GITLAB = app("GitLab", "gitlab");
const LINEAR = app("Linear", "linear");
const JIRA = app("Jira", "jira");
const CONFLUENCE = app("Confluence", "confluence");
const ASANA = app("Asana", "asana");
const SENTRY = app("Sentry", "sentry");
const DATADOG = app("Datadog", "datadog");
const PAGERDUTY = app("PagerDuty", "pagerduty");
const FIGMA = app("Figma", "figma");
const POSTHOG = app("PostHog", "posthog");
const MIXPANEL = app("Mixpanel", "mixpanel");
const AMPLITUDE = app("Amplitude", "amplitude");
const GA = app("Google Analytics", "googleanalytics");
const FIRECRAWL = app("Firecrawl", "firecrawl");
const TAVILY = app("Tavily", "tavily");
const HUBSPOT = app("HubSpot", "hubspot");
const SALESFORCE = app("Salesforce", "salesforce");
const MAILCHIMP = app("Mailchimp", "mailchimp");
const KLAVIYO = app("Klaviyo", "klaviyo");
const LINKEDIN = app("LinkedIn", "linkedin");
const TYPEFULLY = app("Typefully", "typefully");
const YOUTUBE = app("YouTube", "youtube");
const INSTAGRAM = app("Instagram", "instagram");
const FACEBOOK = app("Facebook", "facebook");
const CALENDLY = app("Calendly", "calendly");
const INTERCOM = app("Intercom", "intercom");
const FRESHDESK = app("Freshdesk", "freshdesk");
const ZENDESK = app("Zendesk", "zendesk");
const GONG = app("Gong", "gong");
const STRIPE = app("Stripe", "stripe");
const PAYPAL = app("PayPal", "paypal");
const XERO = app("Xero", "xero");
const SHOPIFY = app("Shopify", "shopify");
const DOCUSIGN = app("DocuSign", "docusign");
const PANDADOC = app("PandaDoc", "pandadoc");
const LEVER = app("Lever", "lever");
const CANVA = app("Canva", "canva");
const ELEVENLABS = app("ElevenLabs", "elevenlabs");

export const MORE_CATEGORIES: RecipeCategory[] = [
  { id: "content", label: "Content & media" },
  { id: "product", label: "Product & design" },
  { id: "support", label: "Customer support" },
  { id: "ecommerce", label: "E-commerce" },
];

export const MORE_RECIPES: Recipe[] = [
  // Marketing & growth
  {
    category: "marketing",
    id: "ad-spend-pacing",
    steps: [
      "Pull month-to-date spend and clicks for each campaign from Google Analytics",
      "Project the month-end spend against each campaign's budget",
      "Write the pacing table to the Pacing sheet, with over and under flags",
      "Post the three biggest risks to #marketing in Slack",
    ],
    summary:
      "Flags campaigns that will overspend or underspend this month, before the money is gone.",
    title: "Ad spend pacing check",
    toolkits: [GA, SHEETS, SLACK],
  },
  {
    category: "marketing",
    id: "competitor-watch",
    steps: [
      "Crawl the pricing and changelog pages of the listed competitors",
      "Search the web for their launches and press this week",
      "Summarise what changed for each competitor, with the source link",
      "Write the watch to Notion and post the highlights to #market-intel",
    ],
    summary:
      "A weekly watch on competitor pages, pricing and launches, summarised for the team.",
    title: "Weekly competitor watch",
    toolkits: [FIRECRAWL, TAVILY, NOTION, SLACK],
  },
  {
    category: "marketing",
    id: "press-kit",
    steps: [
      "Read the launch narrative and the product facts in Notion",
      "Gather the logos, screenshots and founder photos from Drive",
      "Write the press kit in Google Docs, with a fact sheet and boilerplate",
      "Draft an outreach email to the journalists on the media list in Gmail, for review",
    ],
    summary:
      "A press kit from your launch page and assets, ready to send to journalists.",
    title: "Build a press kit",
    toolkits: [NOTION, DRIVE, DOCS, GMAIL],
  },
  {
    category: "marketing",
    id: "lead-magnet-to-sequence",
    steps: [
      "Read the lead magnet document",
      "Draft a five-email welcome sequence that delivers and follows up on it",
      "Create the sequence in Mailchimp, for the new sign-ups list",
      "Log each new opt-in in the HubSpot contacts and the sign-up sheet",
    ],
    summary:
      "Turns a lead magnet into a welcome sequence and tracks which leads opt in.",
    title: "Lead magnet to welcome sequence",
    toolkits: [DOCS, MAILCHIMP, HUBSPOT, SHEETS],
  },
  {
    category: "marketing",
    id: "webinar-follow-up",
    steps: [
      "Find the webinar recording on YouTube and its attendee list in HubSpot",
      "Draft a follow-up email with the recording, the key points and a next step",
      "Create the follow-up campaign in Mailchimp for attendees only",
      "Draft a LinkedIn thank-you post for your review",
      "Post the attendee count and send status to #marketing",
    ],
    summary:
      "After a webinar, sends the recording and a follow-up to everyone who attended.",
    title: "Webinar follow-up",
    toolkits: [YOUTUBE, MAILCHIMP, HUBSPOT, LINKEDIN, SLACK],
  },

  // Engineering
  {
    category: "engineering",
    id: "bug-to-ticket",
    steps: [
      "Read the new high-volume Sentry issues from the last 24 hours",
      "Find the code owners for each affected file in GitHub",
      "Create a Linear bug per issue, with the stack trace and the users affected",
      "Post each new bug and its owner to #engineering in Slack",
    ],
    summary:
      "Turns a Sentry error into a Linear bug with the stack trace, the affected users and an owner.",
    title: "Sentry error to Linear bug",
    toolkits: [SENTRY, GITHUB, LINEAR, SLACK],
  },
  {
    category: "engineering",
    id: "dependency-audit",
    steps: [
      "List the repositories in the organization",
      "Read each lockfile and flag dependencies with known vulnerabilities",
      "Rank the findings by severity and the number of repositories affected",
      "Write the audit to Notion and post the critical ones to #security",
    ],
    summary:
      "Lists the outdated and vulnerable dependencies across your repositories, by risk.",
    title: "Dependency and vulnerability audit",
    toolkits: [GITHUB, GITLAB, SLACK, NOTION],
  },
  {
    category: "engineering",
    id: "onboarding-repo",
    steps: [
      "Read the setup steps from the repository README and its scripts",
      "Pull the current onboarding tickets from Jira",
      "Write a day-one guide in Confluence, with the commands and the first tasks",
      "Book the new engineer's first-day pairing sessions on the team calendar",
    ],
    summary:
      "Writes a setup guide for a new engineer from the repository, the docs and the tickets.",
    title: "New engineer setup guide",
    toolkits: [GITHUB, CONFLUENCE, JIRA, SLACK, CAL],
  },
  {
    category: "engineering",
    id: "api-changelog",
    steps: [
      "List the merged changes that touch the public API since the last release",
      "Mark the breaking changes and the deprecations",
      "Write the changelog and the migration notes in Notion",
      "Draft the developer announcement email for your review",
    ],
    summary:
      "Drafts a changelog for API consumers from the merged changes and the breaking-change list.",
    title: "API changelog draft",
    toolkits: [GITHUB, NOTION, SLACK, GMAIL],
  },
  {
    category: "engineering",
    id: "sprint-capacity",
    steps: [
      "Read the open Linear tickets for each engineer and their estimates",
      "Read the time off for the sprint from the calendar",
      "Work out each engineer's available points, with a buffer",
      "Write the capacity plan to the sheet and share it in #eng-planning",
    ],
    summary:
      "Works out how much each engineer can take on next sprint, from their time off and tickets.",
    title: "Sprint capacity plan",
    toolkits: [LINEAR, CAL, SHEETS, SLACK],
  },

  // Finance & ops
  {
    category: "finance",
    id: "paystack-settlements",
    steps: [
      "Pull this week's settlements from Paystack's payout records",
      "Match each settlement to a bank deposit in Xero",
      "Write the matches and the gaps to the reconciliation sheet",
      "Post any settlement with no matching deposit to #finance",
    ],
    summary:
      "Matches Paystack settlements to the bank deposits, and flags any missing payout.",
    title: "Reconcile Paystack settlements",
    toolkits: [PAYPAL, XERO, SHEETS, SLACK],
  },
  {
    category: "finance",
    id: "vendor-bills",
    steps: [
      "Find the vendor bills received in Gmail this week, with their attachments",
      "Save each bill to the Bills folder in Drive",
      "Enter the bill, the vendor and the due date in Xero",
      "Post the bills due this week to #finance",
    ],
    summary:
      "Collects vendor bills from email, enters them in Xero, and flags the ones due this week.",
    title: "Enter vendor bills",
    toolkits: [GMAIL, DRIVE, XERO, SHEETS, SLACK],
  },
  {
    category: "finance",
    id: "payroll-check",
    steps: [
      "Read the approved hours for each person from the timesheet sheet",
      "Read the payroll totals for the same period",
      "Flag any difference over 2 percent, with the person and the amount",
      "Email the flagged differences to the approver, for review",
    ],
    summary:
      "Checks this month's payroll against the approved hours and flags any difference.",
    title: "Payroll check against approved hours",
    toolkits: [SHEETS, CAL, GMAIL, SLACK],
  },
  {
    category: "finance",
    id: "subscription-audit",
    steps: [
      "List recurring charges from Stripe for the last three months",
      "Match each charge to a vendor email in Gmail, to find its renewal date",
      "Mark subscriptions with no recent login or use, if the vendor reports it",
      "Write the list to the subscriptions sheet, with the cancel-by dates",
    ],
    summary:
      "Finds software subscriptions you pay for and no longer use, with their renewal dates.",
    title: "Subscription and renewal audit",
    toolkits: [STRIPE, GMAIL, SHEETS, SLACK],
  },
  {
    category: "finance",
    id: "quarterly-board-pack",
    steps: [
      "Pull the quarter's revenue, costs and cash from Xero",
      "Pull the KPIs from the metrics sheet",
      "Write the board narrative in Google Docs, with the numbers and the risks",
      "Save the pack to the Board folder in Drive and draft the cover email for your review",
    ],
    summary:
      "Builds the quarterly board pack from the close, the KPIs and the narrative.",
    title: "Quarterly board pack",
    toolkits: [XERO, SHEETS, DOCS, DRIVE, GMAIL],
  },

  // HR & recruiting
  {
    category: "hr",
    id: "job-posting",
    steps: [
      "Read the role brief in Notion for responsibilities and requirements",
      "Write the job posting in Google Docs, in the company's tone",
      "Create the listing in Lever for the role",
      "Share it on LinkedIn for your review, and post the link to #hiring",
    ],
    summary:
      "Writes a job posting, posts it to the careers page and tracks where it was shared.",
    title: "Write and post a job listing",
    toolkits: [DOCS, LEVER, LINKEDIN, NOTION, SLACK],
  },
  {
    category: "hr",
    id: "reference-check",
    steps: [
      "Read the candidate's scorecard and open questions",
      "Write five reference questions for the role, based on them",
      "Draft the request email to the references, for your review",
      "Log each reference's answers in the reference sheet once received",
    ],
    summary:
      "Drafts reference-check questions for the role and logs the answers.",
    title: "Reference check questions",
    toolkits: [DOCS, GMAIL, SHEETS, CAL],
  },
  {
    category: "hr",
    id: "candidate-rejection",
    steps: [
      "List candidates marked rejected in Lever this week",
      "Draft a courteous rejection for each, with the role and the next step",
      "Send only the drafts you approve, through Gmail",
      "Record each rejection and its date in the pipeline sheet",
    ],
    summary:
      "Sends courteous rejections, and records each one in the pipeline.",
    title: "Candidate rejection emails",
    toolkits: [LEVER, GMAIL, SHEETS],
  },
  {
    category: "hr",
    id: "performance-cycle",
    steps: [
      "List each review due this cycle, with its manager and deadline",
      "Draft a reminder to each manager with their due reviews",
      "Post the outstanding reviews to #people-ops in Slack",
      "Book a calendar check-in for managers who are late",
    ],
    summary:
      "Reminds managers of their review deadlines and collects the self-reviews.",
    title: "Performance review reminders",
    toolkits: [SHEETS, GMAIL, SLACK, CAL],
  },
  {
    category: "hr",
    id: "benefits-faq",
    steps: [
      "Read the benefits policy documents in Drive and Notion",
      "For each question in the team channel, answer from the policy with the section",
      "Mark any question the policy does not answer for a person to handle",
      "Post the answers in the thread, and the open questions to the people lead",
    ],
    summary:
      "Answers common benefits questions from the policy documents, and tells you which need a person.",
    title: "Benefits questions from policy",
    toolkits: [DRIVE, NOTION, SLACK],
  },

  // Office & productivity
  {
    category: "office",
    id: "travel-itinerary",
    steps: [
      "Find the flight, hotel and car confirmations in Gmail",
      "Build one itinerary with times, addresses and confirmation numbers",
      "Add each leg to the calendar, with reminders",
      "Save the itinerary to the Travel folder in Drive",
    ],
    summary:
      "Builds a trip itinerary from your confirmations, and adds it to the calendar.",
    title: "Build a travel itinerary",
    toolkits: [GMAIL, CAL, DRIVE, SHEETS],
  },
  {
    category: "office",
    id: "expense-receipts",
    steps: [
      "Find the receipts in Gmail for the month",
      "Save each one to the month's folder in Drive",
      "Log the date, the vendor and the amount in the receipts sheet",
      "Return the folder link and the total",
    ],
    summary:
      "Gathers receipts from email for the month, into one folder and one sheet.",
    title: "Monthly receipts pack",
    toolkits: [GMAIL, DRIVE, SHEETS],
  },
  {
    category: "office",
    id: "weekly-report",
    steps: [
      "List the tasks completed this week from Google Tasks",
      "List the key meetings and their decisions from the calendar",
      "Pick out three wins from the team channel",
      "Write the update in Google Docs and post it to #team",
    ],
    summary:
      "Writes the weekly team update from the week's tasks, meetings and wins.",
    title: "Weekly team update",
    toolkits: [TASKS, CAL, SLACK, DOCS],
  },
  {
    category: "office",
    id: "meeting-notes-to-tasks",
    steps: [
      "Read the meeting notes from Google Docs",
      "Pull out each action, its owner and its due date",
      "Create the tasks in Google Tasks and link them to the Notion project",
      "Post the owners and due dates to the meeting's Slack channel",
    ],
    summary: "Turns the notes from a meeting into owned tasks, with due dates.",
    title: "Meeting notes into tasks",
    toolkits: [DOCS, TASKS, NOTION, SLACK, CAL],
  },
  {
    category: "office",
    id: "event-planning",
    steps: [
      "Draft three venue options with budgets in the planning sheet",
      "Create the calendar event for the chosen date",
      "Send the invite and track RSVPs in the sheet",
      "Post the agenda and the menu to the team channel",
      "Design a simple invite card in Canva",
    ],
    summary:
      "Plans a team event: the venue options, the invites and the RSVP tracker.",
    title: "Team event planner",
    toolkits: [CAL, GMAIL, SHEETS, SLACK, CANVA],
  },

  // IT & security
  {
    category: "it",
    id: "new-hire-accounts",
    steps: [
      "Read the role's standard access list from Notion",
      "Propose the accounts and groups for the new hire in each app",
      "Wait for your approval before creating anything",
      "Create the approved accounts and report what was set up",
    ],
    summary:
      "Sets up a new hire's accounts and access, from the role's standard list.",
    title: "New hire account setup",
    toolkits: [GMAIL, SLACK, GITHUB, NOTION, DRIVE],
  },
  {
    category: "it",
    id: "shared-link-audit",
    steps: [
      "List the Drive files shared with anyone with the link",
      "List files shared with accounts outside the company domain",
      "Propose the change for each, with its owner",
      "Post the list to the owners in Slack. Change nothing until approved",
    ],
    summary:
      "Finds files shared publicly or with outside accounts, and proposes fixes.",
    title: "Public and external sharing audit",
    toolkits: [DRIVE, DOCS, SHEETS, SLACK],
  },
  {
    category: "it",
    id: "security-questionnaire",
    steps: [
      "Read the questionnaire from Drive",
      "Answer each question from the security policy in Notion, with the section",
      "Mark the answers that need evidence or a person",
      "Save the draft answers in Google Docs and draft the reply in Gmail for review",
    ],
    summary:
      "Answers a customer's security questionnaire from your policies, and flags the gaps.",
    title: "Customer security questionnaire",
    toolkits: [DRIVE, NOTION, DOCS, GMAIL],
  },
  {
    category: "it",
    id: "access-recertification",
    steps: [
      "List each person's access in GitHub, Slack and Google Workspace",
      "Compare it with each person's role in Notion",
      "Flag access that the role does not need",
      "Write the review to a sheet for each manager to confirm",
    ],
    summary:
      "Prepares the quarterly access review: who has what, and who should not.",
    title: "Quarterly access review",
    toolkits: [GITHUB, SLACK, GMAIL, SHEETS, NOTION],
  },
  {
    category: "it",
    id: "incident-comms",
    steps: [
      "Read the current incident status from PagerDuty",
      "Check the affected service on Datadog for the scope",
      "Draft the status update for customers and for the team",
      "Keep the timeline in Notion, and post each update to #incidents",
    ],
    summary:
      "Drafts status updates for an outage, and keeps the timeline as the incident moves.",
    title: "Outage status updates",
    toolkits: [PAGERDUTY, SLACK, GMAIL, NOTION, DATADOG],
  },

  // Sales & customers
  {
    category: "sales",
    id: "pipeline-review",
    steps: [
      "Read the open deals and their stages from Salesforce",
      "Pull each deal's last call summary from Gong",
      "Flag deals with no activity in 14 days, or a close date that has passed",
      "Write the review to the sheet and post the top five to #sales",
    ],
    summary:
      "A pipeline review before your weekly meeting: deals at risk, and deals to push.",
    title: "Weekly pipeline review",
    toolkits: [SALESFORCE, HUBSPOT, GONG, SHEETS, SLACK],
  },
  {
    category: "sales",
    id: "quote-from-proposal",
    steps: [
      "Read the deal's products, volume and terms from Salesforce",
      "Work out the price from the price list in the sheet",
      "Create the proposal in PandaDoc, with the terms",
      "Draft the email with the proposal for your review",
    ],
    summary:
      "Builds a quote and a proposal from a deal's details and your price list.",
    title: "Quote and proposal from a deal",
    toolkits: [SALESFORCE, PANDADOC, SHEETS, GMAIL],
  },
  {
    category: "sales",
    id: "contract-renewal-flags",
    steps: [
      "List contracts renewing in the next 90 days from Salesforce",
      "Check the signed copies in DocuSign for the renewal terms",
      "Pull the last call's notes from Gong for each account",
      "Draft a conversation starter per account, and book a call slot for your approval",
    ],
    summary:
      "Finds contracts close to renewal and drafts the conversation starters.",
    title: "Contract renewal conversations",
    toolkits: [SALESFORCE, DOCUSIGN, GMAIL, CAL, GONG],
  },
  {
    category: "sales",
    id: "prospect-research",
    steps: [
      "Search the web for the company's news, funding and product changes",
      "Find the decision makers on LinkedIn, with their roles",
      "Check HubSpot for any past contact with the company",
      "Write a one-page brief in Notion, with the angle for the first call",
    ],
    summary:
      "Researches a prospect's company and people, and writes a short brief.",
    title: "Prospect research brief",
    toolkits: [TAVILY, LINKEDIN, HUBSPOT, NOTION],
  },
  {
    category: "sales",
    id: "customer-health",
    steps: [
      "Pull usage for each customer from Amplitude",
      "Count open and recent support tickets from Intercom",
      "Score each customer, and note the change since last month",
      "Post the accounts at risk to #customer-success",
    ],
    summary:
      "Scores each customer's health from usage, support tickets and sentiment.",
    title: "Customer health scores",
    toolkits: [INTERCOM, SHEETS, AMPLITUDE, SLACK, GONG],
  },

  // Content & media
  {
    category: "content",
    id: "video-to-clips",
    steps: [
      "Find the video's key moments from its transcript",
      "Draft a caption and a hook for each clip",
      "Build a posting plan across the channels, one clip per day",
      "Schedule the posts for your approval before anything goes live",
    ],
    summary:
      "Turns a long video into short clips, with captions and a posting plan.",
    title: "Video into short clips",
    toolkits: [YOUTUBE, ELEVENLABS, TYPEFULLY, LINKEDIN, INSTAGRAM],
  },
  {
    category: "content",
    id: "podcast-to-posts",
    steps: [
      "Read the episode transcript from Google Docs",
      "Write the show notes and the chapter list in Notion",
      "Draft three LinkedIn posts and a thread from the best quotes",
      "Draft the newsletter feature for Mailchimp, for your review",
    ],
    summary: "Turns an episode into show notes, a summary and social posts.",
    title: "Podcast episode to posts",
    toolkits: [DOCS, NOTION, LINKEDIN, TYPEFULLY, MAILCHIMP],
  },
  {
    category: "content",
    id: "content-calendar",
    steps: [
      "Read last month's top posts and pages from Google Analytics",
      "Pick topics from the roadmap in Notion",
      "Write a content calendar in the sheet, with the channel and date for each",
      "Post the calendar to #content for review",
    ],
    summary:
      "Builds a month of content ideas from your topics and last month's results.",
    title: "Monthly content calendar",
    toolkits: [SHEETS, NOTION, GA, LINKEDIN, SLACK],
  },
  {
    category: "content",
    id: "brand-assets",
    steps: [
      "Read the brand guide in Drive and the master design in Figma",
      "Create the size variants for each channel in Canva",
      "Export each variant and save it to the brand folder in Drive",
      "Post the asset list and links to #design",
    ],
    summary:
      "Makes a set of on-brand assets from one design: sizes, variants and exports.",
    title: "Brand asset set",
    toolkits: [CANVA, DRIVE, SLACK, FIGMA],
  },
  {
    category: "content",
    id: "voiceover-script",
    steps: [
      "Read the source document in Google Docs",
      "Write a 90-second voiceover script in plain language",
      "Generate a draft narration with ElevenLabs",
      "Save the script and audio to Drive and post the link for review",
    ],
    summary:
      "Writes a voiceover script from a document and produces a narrated draft.",
    title: "Voiceover script and draft audio",
    toolkits: [DOCS, ELEVENLABS, DRIVE, SLACK],
  },
  {
    category: "content",
    id: "newsletter-builder",
    steps: [
      "Pull the week's published posts from Notion",
      "Pick the team highlights from #wins in Slack",
      "Write the newsletter, with three sections and one call to action",
      "Create the draft in Mailchimp and send a test to your inbox",
    ],
    summary:
      "Builds a weekly newsletter from the week's posts, news and team highlights.",
    title: "Weekly newsletter",
    toolkits: [NOTION, LINKEDIN, MAILCHIMP, SLACK, GMAIL],
  },
  {
    category: "content",
    id: "review-responses",
    steps: [
      "List the new reviews and mentions from the last 48 hours",
      "Group them by sentiment: praise, question, complaint",
      "Draft a reply for each, in the brand voice",
      "Post the drafts to the approvals sheet. Reply only once you approve",
    ],
    summary:
      "Drafts replies to reviews and mentions, grouped by tone, for you to approve.",
    title: "Draft review responses",
    toolkits: [GMAIL, SHEETS, SLACK, INSTAGRAM, FACEBOOK],
  },

  // Product & design
  {
    category: "product",
    id: "feedback-to-roadmap",
    steps: [
      "Read the feedback from Intercom and Freshdesk from the last month",
      "Group it into themes, with the count of customers for each",
      "Check each theme against the Linear backlog for matches",
      "Propose roadmap items in Notion, ranked by customers and effort",
    ],
    summary: "Groups customer feedback into themes and proposes roadmap items.",
    title: "Feedback into roadmap themes",
    toolkits: [INTERCOM, FRESHDESK, LINEAR, NOTION, SHEETS],
  },
  {
    category: "product",
    id: "usability-findings",
    steps: [
      "Read the session notes from Drive",
      "List each finding, with how many participants hit it",
      "Link each finding to the matching screen in Figma",
      "Write the report in Google Docs and post the top findings to #product",
    ],
    summary:
      "Summarises usability sessions into findings, with the frames that prove them.",
    title: "Usability findings report",
    toolkits: [DRIVE, DOCS, FIGMA, NOTION, SLACK],
  },
  {
    category: "product",
    id: "release-announcement",
    steps: [
      "Read the release notes from Notion",
      "Write a short announcement for each of LinkedIn, the thread and the email",
      "Create the email draft in Mailchimp, for your review",
      "Post the drafts to #launch for sign-off",
    ],
    summary:
      "Writes the release announcement for each channel from the release notes.",
    title: "Release announcement set",
    toolkits: [NOTION, LINKEDIN, TYPEFULLY, MAILCHIMP, SLACK],
  },
  {
    category: "product",
    id: "feature-adoption",
    steps: [
      "Pull the usage of each new feature from Mixpanel",
      "Work out the adoption rate and the trend since launch",
      "Find accounts that use the core product but not the new feature",
      "Write the table to the adoption sheet and post the summary to #product",
    ],
    summary:
      "Shows how new features are being used, and which users have not tried them.",
    title: "Feature adoption check",
    toolkits: [MIXPANEL, POSTHOG, SHEETS, SLACK],
  },
  {
    category: "product",
    id: "roadmap-status",
    steps: [
      "Read the roadmap milestones in Notion",
      "Pull the status of each milestone's tickets from Linear",
      "Flag milestones at risk, with the reason",
      "Post the status to #roadmap, with the at-risk items first",
    ],
    summary:
      "A status update on the roadmap, from the tickets and the milestones.",
    title: "Roadmap status update",
    toolkits: [LINEAR, ASANA, NOTION, SLACK],
  },
  {
    category: "product",
    id: "spec-review",
    steps: [
      "Read the spec in Notion",
      "Check it against the linked designs in Figma",
      "List the gaps: unclear requirements, missing edge cases, unanswered questions",
      "Comment on the spec in Confluence and post the summary to the team",
    ],
    summary:
      "Reviews a spec for gaps, unclear requirements and missing edge cases.",
    title: "Spec gap review",
    toolkits: [NOTION, CONFLUENCE, JIRA, FIGMA, SLACK],
  },
  {
    category: "product",
    id: "user-interview-recruit",
    steps: [
      "Find customers in the target segment from HubSpot",
      "Draft the invitation with the incentive, for your approval",
      "Send approved invites through Gmail",
      "Track responses in the recruiting sheet and book the slots in Calendly",
    ],
    summary:
      "Finds and invites users for interviews, from the segments you need.",
    title: "Recruit user interviews",
    toolkits: [HUBSPOT, GMAIL, CALENDLY, SHEETS],
  },

  // Customer support
  {
    category: "support",
    id: "ticket-triage",
    steps: [
      "List the new tickets from Zendesk",
      "Sort each by urgency and topic, with the reason",
      "Draft the first reply, using the help articles in Notion",
      "Post the urgent tickets to #support, and leave the replies for approval",
    ],
    summary:
      "Sorts new support tickets by urgency and topic, and drafts the first reply.",
    title: "Support ticket triage",
    toolkits: [ZENDESK, INTERCOM, SLACK, NOTION],
  },
  {
    category: "support",
    id: "help-article-gaps",
    steps: [
      "Read the last month's support questions from Intercom and Freshdesk",
      "Group the questions by topic and count them",
      "Check each topic against the help articles in Notion",
      "List the topics with no article, most asked first, in the gaps sheet",
    ],
    summary:
      "Finds the questions customers keep asking that have no help article.",
    title: "Help article gap finder",
    toolkits: [INTERCOM, FRESHDESK, NOTION, SHEETS],
  },
  {
    category: "support",
    id: "csat-digest",
    steps: [
      "Pull this week's satisfaction scores and comments from Zendesk",
      "Work out the average and the change from last week",
      "Pick out the comments that need a reply or praise",
      "Post the digest to #support and email the leads the list",
    ],
    summary:
      "A weekly summary of customer satisfaction, with the comments worth reading.",
    title: "Weekly satisfaction digest",
    toolkits: [ZENDESK, SHEETS, SLACK, GMAIL],
  },
  {
    category: "support",
    id: "refund-requests",
    steps: [
      "Read the open refund requests from Zendesk",
      "Check each against the refund policy in Notion and the payment in Stripe",
      "Mark the requests that qualify, and the ones that need a decision",
      "Post the decisions to #support for your approval. Refund nothing until approved",
    ],
    summary:
      "Checks each refund request against the policy, and prepares the decision.",
    title: "Refund request check",
    toolkits: [ZENDESK, STRIPE, GMAIL, NOTION, SLACK],
  },
  {
    category: "support",
    id: "escalation-handoff",
    steps: [
      "Read the escalated ticket and its conversation",
      "Write the reproduction steps and what the customer already tried",
      "Create the Jira bug with the details and the customer impact",
      "Post the link to #engineering and update the ticket for the customer",
    ],
    summary:
      "Hands an escalated ticket to engineering, with the steps the customer already took.",
    title: "Escalate a ticket to engineering",
    toolkits: [ZENDESK, JIRA, SLACK, INTERCOM],
  },
  {
    category: "support",
    id: "onboarding-check-ins",
    steps: [
      "List customers who signed up in the last 14 days from HubSpot",
      "Check which milestones each has reached",
      "Draft the check-in email for the next missing milestone",
      "Book a call for anyone who has not reached the first milestone",
    ],
    summary:
      "Reaches out to new customers at day 3, 7 and 14 with the right next step.",
    title: "New customer check-ins",
    toolkits: [HUBSPOT, GMAIL, CAL, SHEETS],
  },

  {
    category: "support",
    id: "sla-breach-watch",
    steps: [
      "List open tickets and their response deadlines from Zendesk",
      "Flag tickets within two hours of breaching",
      "Check whether each has a linked Jira bug",
      "Post the at-risk tickets to #support and log them in the SLA sheet",
    ],
    summary:
      "Finds tickets close to breaching their response time, and escalates them before they do.",
    title: "SLA breach watch",
    toolkits: [ZENDESK, JIRA, SLACK, GMAIL, SHEETS],
  },
  // E-commerce
  {
    category: "ecommerce",
    id: "shopify-stock",
    steps: [
      "Read the stock levels for each product from Shopify",
      "Compare them with the sales rate over the last 30 days",
      "Flag products that will run out within two weeks",
      "Draft the reorder email to each supplier, for your approval",
    ],
    summary:
      "Flags products running low, and drafts the reorder for your approval.",
    title: "Low stock and reorder",
    toolkits: [SHOPIFY, SHEETS, GMAIL, SLACK],
  },
  {
    category: "ecommerce",
    id: "abandoned-carts",
    steps: [
      "List carts abandoned in the last 24 hours from Shopify",
      "Group them by the products and the value",
      "Create a reminder flow in Klaviyo for the high-value carts",
      "Log the reminder and its result in the sheet",
    ],
    summary:
      "Finds abandoned carts from the last day, and drafts a reminder for each.",
    title: "Abandoned cart reminders",
    toolkits: [SHOPIFY, KLAVIYO, SHEETS],
  },
  {
    category: "ecommerce",
    id: "returns-report",
    steps: [
      "List the returns from the last week from Shopify",
      "Group them by product and by the reason given",
      "Work out the cost of the returns, and the change from last week",
      "Post the report to #operations and send it to the product lead",
    ],
    summary:
      "A weekly returns report: the top reasons, the products, and the cost.",
    title: "Weekly returns report",
    toolkits: [SHOPIFY, SHEETS, SLACK, GMAIL],
  },
  {
    category: "ecommerce",
    id: "product-listing-check",
    steps: [
      "Read each product's title, description, price and images from Shopify",
      "Flag missing details, short descriptions and images that are not the right size",
      "Check the image files for each product in Drive",
      "Write the checklist to the sheet, with the products to fix first",
    ],
    summary:
      "Checks product listings for missing details, weak titles and broken images.",
    title: "Product listing quality check",
    toolkits: [SHOPIFY, SHEETS, DRIVE, SLACK],
  },
  {
    category: "ecommerce",
    id: "supplier-scorecard",
    steps: [
      "Read the delivery dates and quantities from the receiving sheet",
      "Count the defects reported by the team in Slack",
      "Compare the prices paid with the agreed prices in Xero",
      "Write the scorecard to the sheet, with the suppliers to review",
    ],
    summary:
      "Scores each supplier on delivery time, quality and price, each month.",
    title: "Monthly supplier scorecard",
    toolkits: [SHEETS, GMAIL, SLACK, XERO],
  },
  {
    category: "ecommerce",
    id: "sale-campaign-plan",
    steps: [
      "Pick the products and the discount from the sale plan sheet",
      "Check the stock for each product on Shopify",
      "Draft the sale emails in Mailchimp, with the start and end dates",
      "Draft the Instagram posts for the sale, and post the schedule to #marketing",
    ],
    summary:
      "Plans a sale: the products, the discount, the emails and the schedule.",
    title: "Plan a sale campaign",
    toolkits: [SHOPIFY, MAILCHIMP, INSTAGRAM, SHEETS, SLACK],
  },
  {
    category: "ecommerce",
    id: "gift-card-reconcile",
    steps: [
      "Pull this month's gift card sales from Shopify",
      "Pull the redemptions and the card payments from Stripe",
      "Match them to the liability balance in Xero",
      "Write the differences to the reconciliation sheet and post them to #finance",
    ],
    summary:
      "Matches gift card sales and redemptions to the books, and flags any balance that does not tie.",
    title: "Gift card reconciliation",
    toolkits: [SHOPIFY, STRIPE, XERO, SHEETS, SLACK],
  },
];
