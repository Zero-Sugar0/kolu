// Further recipes and four more categories. Each combines several apps (four to seven) across
// several steps. App slugs are Composio's.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });

const GMAIL = app("Gmail", "gmail");
const SHEETS = app("Google Sheets", "googlesheets");
const DOCS = app("Google Docs", "googledocs");
const DRIVE = app("Google Drive", "googledrive");
const CAL = app("Google Calendar", "googlecalendar");
const NOTION = app("Notion", "notion");
const SLACK = app("Slack", "slack");
const GITHUB = app("GitHub", "github");
const LINEAR = app("Linear", "linear");
const JIRA = app("Jira", "jira");
const CONFLUENCE = app("Confluence", "confluence");
const POSTHOG = app("PostHog", "posthog");
const MIXPANEL = app("Mixpanel", "mixpanel");
const AMPLITUDE = app("Amplitude", "amplitude");
const GA = app("Google Analytics", "googleanalytics");
const BIGQUERY = app("Google BigQuery", "googlebigquery");
const SUPABASE = app("Supabase", "supabase");
const HUBSPOT = app("HubSpot", "hubspot");
const _SALESFORCE = app("Salesforce", "salesforce");
const DOCUSIGN = app("DocuSign", "docusign");
const _PANDADOC = app("PandaDoc", "pandadoc");
const XERO = app("Xero", "xero");
const STRIPE = app("Stripe", "stripe");
const SHOPIFY = app("Shopify", "shopify");
const KLAVIYO = app("Klaviyo", "klaviyo");
const BAMBOOHR = app("BambooHR", "bamboohr");
const _LEVER = app("Lever", "lever");
const ZENDESK = app("Zendesk", "zendesk");
const INTERCOM = app("Intercom", "intercom");
const FRESHDESK = app("Freshdesk", "freshdesk");
const GONG = app("Gong", "gong");
const PAGERDUTY = app("PagerDuty", "pagerduty");
const _DATADOG = app("Datadog", "datadog");
const FIGMA = app("Figma", "figma");
const CANVA = app("Canva", "canva");
const ELEVENLABS = app("ElevenLabs", "elevenlabs");
const YOUTUBE = app("YouTube", "youtube");
const TYPEFULLY = app("Typefully", "typefully");
const LINKEDIN = app("LinkedIn", "linkedin");
const MAILCHIMP = app("Mailchimp", "mailchimp");
const _CALENDLY = app("Calendly", "calendly");
const TAVILY = app("Tavily", "tavily");
const ASANA = app("Asana", "asana");
const _TRELLO = app("Trello", "trello");
const AIRTABLE = app("Airtable", "airtable");
const UPS = app("UPS", "ups");
const FIRECRAWL = app("Firecrawl", "firecrawl");
const FEDEX = app("FedEx", "fedex");

export const EXTRA_CATEGORIES: RecipeCategory[] = [
  { id: "legal", label: "Legal & compliance" },
  { id: "data", label: "Data & analytics" },
  { id: "operations", label: "Operations & logistics" },
  { id: "executive", label: "Executive & strategy" },
];

export const EXTRA_RECIPES: Recipe[] = [
  // Legal & compliance (new)
  {
    category: "legal",
    id: "contract-review",
    steps: [
      "Read the incoming contract from Drive",
      "Compare each clause with the standard terms in Notion",
      "Mark each deviation, with the risk level and a suggested redline",
      "Draft the summary for legal review in Google Docs, and post it to #legal",
    ],
    summary:
      "Reviews an incoming contract against your standard terms, and marks each deviation.",
    title: "Contract review against standard terms",
    toolkits: [DRIVE, DOCS, NOTION, GMAIL, SLACK],
  },
  {
    category: "legal",
    id: "nda-tracker",
    steps: [
      "List the signed NDAs in DocuSign with their signing dates",
      "Work out each expiry date from its terms",
      "Write the tracker to the sheet, with the renewals due in 60 days first",
      "Add a reminder to the calendar for each renewal, and draft the renewal emails",
    ],
    summary:
      "Tracks every NDA: who signed, when it expires, and which need renewing.",
    title: "NDA tracker and renewals",
    toolkits: [DOCUSIGN, DRIVE, SHEETS, GMAIL, CAL],
  },
  {
    category: "legal",
    id: "policy-acknowledgements",
    steps: [
      "Find the updated policies in Drive",
      "List everyone who must acknowledge them from BambooHR",
      "Send the acknowledgement request, for your approval",
      "Chase the people who have not replied after a week, and log each reply",
    ],
    summary:
      "Sends each policy to the team for acknowledgement, and chases anyone who has not replied.",
    title: "Policy acknowledgement campaign",
    toolkits: [DRIVE, GMAIL, SHEETS, SLACK, BAMBOOHR],
  },
  {
    category: "legal",
    id: "dsar-requests",
    steps: [
      "Confirm the requester's identity and the request date",
      "Find the person's records in HubSpot, Supabase and Drive",
      "Compile the data into one export, with what must be deleted marked",
      "Draft the response for legal review. Send nothing until approved",
    ],
    summary:
      "Works through a data subject request: finds the person's data across your apps, and prepares the response.",
    title: "Data subject access request",
    toolkits: [GMAIL, HUBSPOT, NOTION, DRIVE, SUPABASE],
  },
  {
    category: "legal",
    id: "vendor-contract-renewals",
    steps: [
      "List the vendor contracts from the register sheet",
      "Find each contract's notice period and its renewal date",
      "Check the spend with each vendor in Xero",
      "Add the notice deadlines to the calendar, and post the upcoming ones to the owners",
    ],
    summary:
      "Lists vendor contracts due to renew, with the notice dates you must act by.",
    title: "Vendor contract notice dates",
    toolkits: [DRIVE, SHEETS, XERO, GMAIL, CAL],
  },
  {
    category: "legal",
    id: "regulatory-digest",
    steps: [
      "Search for regulatory updates in your jurisdictions this week",
      "Keep only the changes that touch your products or data",
      "Rank each by impact and deadline",
      "Write the digest in Notion and send the summary to the legal lead",
    ],
    summary:
      "A weekly digest of regulatory changes that touch your business, ranked by impact.",
    title: "Weekly regulatory digest",
    toolkits: [TAVILY, NOTION, SLACK, GMAIL],
  },
  {
    category: "legal",
    id: "board-minutes",
    steps: [
      "Read the board meeting notes from Google Docs",
      "Write the minutes, with attendees, the agenda and each decision",
      "Set out each resolution with the vote and the owner",
      "Save the draft to the Board folder and send it to the company secretary for review",
    ],
    summary:
      "Turns the meeting notes into draft board minutes, with the resolutions set out.",
    title: "Draft board minutes",
    toolkits: [DOCS, DRIVE, GMAIL, CAL, NOTION],
  },

  // Data & analytics (new)
  {
    category: "data",
    id: "weekly-kpi-dashboard",
    steps: [
      "Pull this week's traffic from Google Analytics and product usage from PostHog",
      "Pull revenue and churn from Stripe",
      "Write the KPIs to the dashboard sheet, with week-over-week change",
      "Post any metric that moved more than 15 percent to #metrics",
    ],
    summary:
      "Refreshes the weekly KPI sheet from the source tools, and flags any metric that moved sharply.",
    title: "Weekly KPI refresh",
    toolkits: [GA, POSTHOG, STRIPE, SHEETS, SLACK],
  },
  {
    category: "data",
    id: "data-quality-check",
    steps: [
      "Run the agreed checks on the core tables in BigQuery",
      "Check each table for missing values, duplicate keys and stale loads",
      "Log each failure in the data quality sheet, with its owner",
      "Open a Jira ticket for each failure that blocks a report",
    ],
    summary:
      "Checks the key tables for missing values, duplicates and stale data, and reports them.",
    title: "Data quality check",
    toolkits: [BIGQUERY, SUPABASE, SHEETS, SLACK, JIRA],
  },
  {
    category: "data",
    id: "cohort-retention",
    steps: [
      "Pull each monthly sign-up cohort's activity from Amplitude",
      "Work out retention at weeks 1, 4 and 12",
      "Write the cohort table to the sheet, with the trend in each column",
      "Summarise the change in Google Docs for the product review",
    ],
    summary:
      "Builds a monthly cohort retention table from usage, and reads out the trend.",
    title: "Monthly cohort retention",
    toolkits: [AMPLITUDE, MIXPANEL, SHEETS, DOCS],
  },
  {
    category: "data",
    id: "anomaly-alerts",
    steps: [
      "Pull yesterday's values for the key metrics",
      "Compare each with its usual range for that weekday",
      "Alert #data in Slack for any value outside its range",
      "Raise a PagerDuty alert only for a metric that breaks a critical threshold",
    ],
    summary:
      "Watches key numbers each day and alerts you when one behaves unexpectedly.",
    title: "Daily anomaly alerts",
    toolkits: [POSTHOG, GA, BIGQUERY, SLACK, PAGERDUTY],
  },
  {
    category: "data",
    id: "metric-definitions",
    steps: [
      "Read the metric definitions in Notion and Confluence",
      "Check the reports in the sheet for the definition each one uses",
      "Flag every report that uses a different definition, with the difference",
      "Open a Linear ticket for each mismatch, and post the summary to #data",
    ],
    summary:
      "Keeps the metric definitions in one place, and flags where a report uses a different one.",
    title: "Metric definitions register",
    toolkits: [NOTION, CONFLUENCE, SHEETS, LINEAR, SLACK],
  },
  {
    category: "data",
    id: "query-to-slide",
    steps: [
      "Write the query that answers the question, and run it in BigQuery",
      "Check the result against a second source in the sheet",
      "Write a one-slide answer in Google Docs, with the chart and the caveat",
      "Save it to the Answers folder in Drive and post the link to the asker",
    ],
    summary:
      "Turns a question into a query, its result and a one-slide answer.",
    title: "Question to answer slide",
    toolkits: [BIGQUERY, SHEETS, DOCS, DRIVE, SLACK],
  },
  {
    category: "data",
    id: "churn-model-inputs",
    steps: [
      "Pull each account's usage from Supabase",
      "Add the billing status from Stripe and the support volume from Intercom",
      "Build the weekly input table, one row per account",
      "Write it to the model sheet and flag any account with missing inputs",
    ],
    summary:
      "Prepares the weekly input table for the churn model, from usage, billing and support.",
    title: "Churn model inputs",
    toolkits: [SUPABASE, STRIPE, INTERCOM, BIGQUERY, SHEETS],
  },

  // Operations & logistics (new)
  {
    category: "operations",
    id: "shipment-tracking",
    steps: [
      "List the open shipments from the orders sheet",
      "Check each one's status with UPS and FedEx",
      "Flag any shipment late against its promised date, or stuck for two days",
      "Post the late shipments to #operations and email the customers a status update, for approval",
    ],
    summary:
      "Checks every open shipment, and tells you which are late or stuck.",
    title: "Shipment tracking check",
    toolkits: [UPS, FEDEX, SHEETS, SLACK, GMAIL],
  },
  {
    category: "operations",
    id: "supplier-onboarding",
    steps: [
      "Collect the supplier's documents and details from the email thread",
      "Check the registration and bank details against the policy",
      "Create the supplier record in Xero, for approval",
      "Send the supplier agreement through DocuSign once approved",
    ],
    summary:
      "Gathers a new supplier's details, checks them, and sets them up for ordering.",
    title: "New supplier onboarding",
    toolkits: [DRIVE, GMAIL, XERO, SHEETS, DOCUSIGN],
  },
  {
    category: "operations",
    id: "receiving-reconciliation",
    steps: [
      "Read this week's deliveries from the receiving sheet",
      "Match each to its purchase order in Xero",
      "Flag every shortfall and overage, with the quantities",
      "Post the discrepancies to the buyer in Slack, and email the supplier for the ones over tolerance",
    ],
    summary:
      "Matches each delivery to its purchase order, and flags shortfalls and overages.",
    title: "Goods receiving reconciliation",
    toolkits: [SHEETS, GMAIL, XERO, SLACK],
  },
  {
    category: "operations",
    id: "cycle-count",
    steps: [
      "Pick the locations and items for this week's count from the plan",
      "Book the count slots on the team calendar",
      "Compare each counted quantity with the system quantity after the count",
      "Write the variances to the sheet and post the large ones to #operations",
    ],
    summary:
      "Plans the stock count for the week, and compares the count with the system.",
    title: "Weekly cycle count plan",
    toolkits: [SHOPIFY, SHEETS, SLACK, CAL],
  },
  {
    category: "operations",
    id: "delivery-delay-notices",
    steps: [
      "Find the orders whose carrier now shows a delay",
      "Work out the new date from the carrier's update",
      "Draft a delay notice for each order, with the new date and an apology where due",
      "Send the notices after your approval, and log each one in Shopify",
    ],
    summary:
      "Tells customers about delivery delays before they ask, with a new date.",
    title: "Proactive delay notices",
    toolkits: [UPS, FEDEX, GMAIL, SHOPIFY, SLACK],
  },
  {
    category: "operations",
    id: "vendor-scorecard-ops",
    steps: [
      "Read each vendor's delivery dates from the receiving sheet",
      "Count the defects and the open issues in Asana",
      "Measure how quickly each vendor replied to emails",
      "Write the scorecard to the sheet, with the vendors to review",
    ],
    summary:
      "Scores each vendor on delivery time, defects and responsiveness, each month.",
    title: "Monthly vendor scorecard",
    toolkits: [SHEETS, GMAIL, SLACK, XERO, ASANA],
  },
  {
    category: "operations",
    id: "route-planning",
    steps: [
      "Read tomorrow's delivery addresses from the orders sheet",
      "Group the addresses into routes by area and time window",
      "Check the road closures and the travel times for each route",
      "Post the routes to the drivers in Slack, and add them to the calendar",
    ],
    summary:
      "Plans the next day's deliveries into efficient routes, from the orders and the addresses.",
    title: "Delivery route plan",
    toolkits: [SHEETS, GMAIL, CAL, SLACK, TAVILY],
  },

  // Executive & strategy (new)
  {
    category: "executive",
    id: "weekly-exec-brief",
    steps: [
      "Pull the week's revenue and pipeline numbers",
      "Pull the top risks and their owners from Notion",
      "Pull the milestones that moved this week from Linear",
      "Write the one-page brief in Notion, with the decisions needed first",
    ],
    summary:
      "A one-page brief for the leadership team: what moved, what is at risk, and what needs a decision.",
    title: "Weekly executive brief",
    toolkits: [SHEETS, STRIPE, HUBSPOT, LINEAR, SLACK, NOTION],
  },
  {
    category: "executive",
    id: "board-prep",
    steps: [
      "Read the last board minutes and the open actions from Google Docs",
      "Pull the quarter's numbers from Xero and the KPI sheet",
      "Write the narrative and the likely questions, with the answers",
      "Save the pack to Drive and send the draft to the chair for review",
    ],
    summary:
      "Gets the board pack ready: the numbers, the narrative and the questions to expect.",
    title: "Board meeting preparation",
    toolkits: [DOCS, SHEETS, DRIVE, XERO, CAL, GMAIL],
  },
  {
    category: "executive",
    id: "okr-progress",
    steps: [
      "List each key result and its current value in the OKR sheet",
      "Pull the linked work and its completion from Linear and Asana",
      "Update each key result's progress and flag the ones off track",
      "Post the OKR summary to #leadership with the at-risk items first",
    ],
    summary: "Updates the OKR progress from the work behind each key result.",
    title: "OKR progress update",
    toolkits: [SHEETS, LINEAR, ASANA, SLACK, NOTION],
  },
  {
    category: "executive",
    id: "competitive-landscape",
    steps: [
      "Search for competitor news and product releases this month",
      "Check the competitor pages for pricing and feature changes",
      "Pull the recent win and loss reasons from HubSpot",
      "Update the landscape page in Notion and post the changes to #strategy",
    ],
    summary:
      "Keeps the competitive landscape current from the news, the product changes and the wins and losses.",
    title: "Competitive landscape update",
    toolkits: [TAVILY, FIRECRAWL, NOTION, HUBSPOT, SLACK],
  },
  {
    category: "executive",
    id: "decision-log",
    steps: [
      "Read the decisions made in this week's leadership meeting notes",
      "Record each with its reason, its owner and the date to review",
      "Add a review reminder to the calendar for each decision",
      "Post the new decisions to #leadership",
    ],
    summary:
      "Records each leadership decision with its reason, owner and review date.",
    title: "Decision log",
    toolkits: [NOTION, DOCS, SLACK, CAL, SHEETS],
  },
  {
    category: "executive",
    id: "investor-update",
    steps: [
      "Pull the month's revenue, cash and runway from Stripe and Xero",
      "Gather the wins and the hiring updates from Notion",
      "Write the update in Google Docs, with the numbers first and the asks last",
      "Draft the email to investors for your review. Send nothing until approved",
    ],
    summary:
      "Drafts the monthly investor update from the numbers, the wins and the asks.",
    title: "Monthly investor update",
    toolkits: [SHEETS, STRIPE, XERO, DOCS, GMAIL, NOTION],
  },
  {
    category: "executive",
    id: "strategy-review",
    steps: [
      "Read the year's strategy goals from Notion",
      "Check progress against each goal in the sheet and Linear",
      "Search for market changes that affect the strategy",
      "Write the review, with what to keep, change and stop, and book the discussion",
    ],
    summary:
      "Reviews the strategy against the year's goals and the market, and lists what to change.",
    title: "Quarterly strategy review",
    toolkits: [NOTION, SHEETS, TAVILY, HUBSPOT, LINEAR, CAL],
  },

  // Added to existing categories
  {
    category: "content",
    id: "voiceover-thumbnail-assets",
    steps: [
      "Generate the voiceover in the configured brand voice",
      "Create the thumbnail in Canva from your brand template",
      "Apply the title text per your brand style guide",
      "Save both outputs to the working folder and post the links for download",
    ],
    summary:
      "Generates the voiceover and the thumbnail together, in your brand voice and template.",
    title: "Voiceover and thumbnail assets",
    toolkits: [ELEVENLABS, CANVA, DRIVE, SLACK],
  },
  {
    category: "content",
    id: "youtube-metadata",
    steps: [
      "Read the video's transcript from Google Docs",
      "Write three title options, a description and the chapter list",
      "Pick the tags from the keyword list in the sheet",
      "Post the metadata for approval in #content before updating the video",
    ],
    summary:
      "Writes the title, description, chapters and tags for each video, from its transcript.",
    title: "YouTube video metadata",
    toolkits: [YOUTUBE, DOCS, SHEETS, SLACK],
  },
  {
    category: "content",
    id: "social-repurpose",
    steps: [
      "Read the long post in Notion",
      "Write a LinkedIn post, a thread and a short email from its main points",
      "Keep each in the voice of the channel",
      "Post the drafts to #content for approval",
    ],
    summary: "Repurposes one long post into a set of channel-ready posts.",
    title: "Repurpose a long post",
    toolkits: [NOTION, LINKEDIN, TYPEFULLY, MAILCHIMP, SLACK],
  },
  {
    category: "content",
    id: "content-audit",
    steps: [
      "Crawl the published pages and list each with its traffic",
      "Flag pages with thin content, outdated facts or broken links",
      "Propose an update, a merge or a removal for each",
      "Write the audit to the sheet and post the priority list to #content",
    ],
    summary:
      "Audits the blog and the pages for outdated facts, thin content and broken links.",
    title: "Content audit",
    toolkits: [FIRECRAWL, SHEETS, GA, NOTION, SLACK],
  },
  {
    category: "content",
    id: "event-recap",
    steps: [
      "Find the event recording and its timestamps on YouTube",
      "Write a recap in Google Docs, with the highlights and quotes",
      "Create a recap graphic in Canva",
      "Draft the LinkedIn post and the recap email for your review",
    ],
    summary:
      "Writes the recap of a live event: highlights, quotes and the follow-up assets.",
    title: "Event recap and assets",
    toolkits: [YOUTUBE, DOCS, CANVA, LINKEDIN, MAILCHIMP],
  },

  {
    category: "product",
    id: "beta-feedback-sync",
    steps: [
      "Collect the beta feedback from Intercom, Freshdesk and email",
      "Group it by theme and count the testers for each",
      "Check each theme against the Linear backlog",
      "Write the roll-up to the sheet and post the top themes to #beta",
    ],
    summary:
      "Gathers beta tester feedback from every channel into one list, ranked by how often it comes up.",
    title: "Beta feedback roll-up",
    toolkits: [INTERCOM, FRESHDESK, GMAIL, LINEAR, SHEETS, SLACK],
  },
  {
    category: "product",
    id: "pricing-experiment",
    steps: [
      "Pull the conversion and revenue for each price variant from Amplitude and Stripe",
      "Check the results for statistical confidence",
      "Write the readout in Google Docs, with the recommended price",
      "Post the readout to #product, marked for the product lead to decide",
    ],
    summary:
      "Reads the results of a pricing test, and says which price to keep.",
    title: "Pricing test readout",
    toolkits: [AMPLITUDE, STRIPE, SHEETS, DOCS, SLACK],
  },
  {
    category: "product",
    id: "changelog-publish",
    steps: [
      "List the tickets shipped this week in Linear",
      "Match them to the merged pull requests in GitHub",
      "Write the changelog in Notion, in user-friendly language",
      "Draft the email to users for your approval, and post the changelog to #product",
    ],
    summary:
      "Publishes the changelog from the shipped tickets, for users and for the team.",
    title: "Publish the changelog",
    toolkits: [LINEAR, GITHUB, NOTION, MAILCHIMP, SLACK],
  },
  {
    category: "product",
    id: "competitor-feature-matrix",
    steps: [
      "Crawl the feature pages of each competitor",
      "Mark each feature as present, partial or absent",
      "Compare each with your roadmap in Notion",
      "Update the matrix in the sheet and flag the gaps that matter most",
    ],
    summary:
      "Keeps a feature matrix against competitors current, from their pages and your roadmap.",
    title: "Competitor feature matrix",
    toolkits: [FIRECRAWL, TAVILY, FIGMA, SHEETS, NOTION],
  },
  {
    category: "product",
    id: "onboarding-funnel",
    steps: [
      "Pull the onboarding steps and the drop-off at each from PostHog",
      "Compare with the same steps in Amplitude",
      "Link each drop-off to the screen in Figma",
      "Create a Linear ticket for the biggest drop-off, and post the summary to #product",
    ],
    summary:
      "Finds where new users drop off in onboarding, and proposes the fix for each step.",
    title: "Onboarding drop-off analysis",
    toolkits: [POSTHOG, AMPLITUDE, FIGMA, LINEAR, SLACK],
  },

  {
    category: "support",
    id: "macro-library",
    steps: [
      "Count how often each macro is used in Zendesk",
      "Find macros that mention a feature or price that has changed",
      "Draft the updates for the macros that are out of date",
      "Post the list for the support lead to approve in #support",
    ],
    summary:
      "Keeps the reply library current: finds the replies used most, and the ones that need updating.",
    title: "Support reply library upkeep",
    toolkits: [ZENDESK, NOTION, SHEETS, SLACK],
  },
  {
    category: "support",
    id: "customer-interview-notes",
    steps: [
      "Read the call notes and transcripts from Gong and Intercom",
      "Group the points into themes, and pick the best customer quotes",
      "Write the themes to Google Docs, with the quotes",
      "Post the themes to #customer-voice",
    ],
    summary: "Turns support calls into themes and quotes for the team.",
    title: "Customer call themes",
    toolkits: [GONG, INTERCOM, DOCS, SHEETS, SLACK],
  },
  {
    category: "support",
    id: "churn-save",
    steps: [
      "List the cancellation requests from Zendesk this week",
      "Check each account's plan and payment history in Stripe",
      "Draft a save offer that fits the account, for your approval",
      "Log each request and its outcome in HubSpot",
    ],
    summary:
      "Finds customers who asked to cancel, and drafts the save offer for each.",
    title: "Cancellation save offers",
    toolkits: [ZENDESK, STRIPE, HUBSPOT, GMAIL, SLACK],
  },
  {
    category: "support",
    id: "warranty-claims",
    steps: [
      "Read the claim and its attachments from Zendesk",
      "Check the purchase date and the warranty terms in Shopify",
      "Mark the claim as valid, invalid or needing evidence",
      "Draft the reply for your approval, and log the decision in the sheet",
    ],
    summary:
      "Checks a warranty claim against the purchase, and prepares the decision.",
    title: "Warranty claim check",
    toolkits: [ZENDESK, SHOPIFY, DRIVE, GMAIL, SHEETS],
  },
  {
    category: "support",
    id: "feedback-survey",
    steps: [
      "List the tickets resolved in the last day",
      "Draft a two-question survey for each, for your approval",
      "Send the surveys and record each response in the sheet",
      "Post the weekly score and the comments to #support",
    ],
    summary:
      "Sends a short survey after each resolved ticket, and reports the answers each week.",
    title: "Post-resolution survey",
    toolkits: [ZENDESK, MAILCHIMP, SHEETS, SLACK],
  },

  {
    category: "ecommerce",
    id: "inventory-low-stock",
    steps: [
      "List all Shopify products with current stock and 30-day sales",
      "Calculate the days of cover for each product, and flag any under 14",
      "Post the ranked list to #ops",
      "Draft the restock emails to each primary supplier, for your approval",
    ],
    summary:
      "Flags each product with fewer than 14 days of stock, ranked, and drafts the restock emails.",
    title: "Low-stock inventory alerts",
    toolkits: [SHOPIFY, SLACK, GMAIL, SHEETS],
  },
  {
    category: "ecommerce",
    id: "product-photo-queue",
    steps: [
      "List the products not yet published in Shopify",
      "Check each for its photos in Drive and its copy in the sheet",
      "Create an Asana task for each missing item, with its owner",
      "Post the queue to #launch with the products due first",
    ],
    summary:
      "Lists the products still waiting for photos or copy, so the launch is not held up.",
    title: "Product photo and copy queue",
    toolkits: [SHOPIFY, DRIVE, SHEETS, SLACK, ASANA],
  },
  {
    category: "ecommerce",
    id: "customer-reviews-digest",
    steps: [
      "Pull this week's product reviews from Shopify",
      "Group the comments into the issues that come up most",
      "Count the reviews by rating for each product",
      "Post the digest to #product and flag the issues for the product owner",
    ],
    summary:
      "Summarises this week's product reviews, and the issues that come up most.",
    title: "Weekly review digest",
    toolkits: [SHOPIFY, SHEETS, SLACK, GMAIL, INTERCOM],
  },
  {
    category: "ecommerce",
    id: "bundle-ideas",
    steps: [
      "Pull the orders from the last quarter from Shopify",
      "Find the products most often bought together",
      "Propose three bundles with the price and the margin",
      "Add the proposals to the sheet for your approval",
    ],
    summary: "Suggests product bundles from what customers buy together.",
    title: "Product bundle suggestions",
    toolkits: [SHOPIFY, AIRTABLE, SHEETS, KLAVIYO],
  },
  {
    category: "ecommerce",
    id: "refund-to-restock",
    steps: [
      "List the returns received today in Shopify",
      "Check each item's condition, and mark it sellable or not",
      "Restock the sellable items, with the count",
      "Record the reasons in the returns sheet, and post the totals to #operations",
    ],
    summary:
      "When a return arrives, restocks the item and records the reason for the return.",
    title: "Returns to restock",
    toolkits: [SHOPIFY, SHEETS, SLACK, XERO],
  },

  // HR & recruiting (replaces one recipe, and adds the onboarding run)
  {
    category: "hr",
    id: "new-hire-onboarding",
    steps: [
      "Start the BambooHR onboarding checklist for the role",
      "Invite the new hire to the team and role-specific Slack channels",
      "Create a personal Notion welcome page with a reading list and goals",
      "Pair a buddy and send an intro message on Slack",
      "Book an HR sync for the new hire on the calendar",
    ],
    summary:
      "Runs a new hire's onboarding: the checklist, the channels, the welcome page and the first meeting.",
    title: "Run a new hire's onboarding",
    toolkits: [BAMBOOHR, SLACK, NOTION, CAL],
  },
];
