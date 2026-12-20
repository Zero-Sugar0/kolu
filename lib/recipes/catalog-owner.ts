// The owner's batch: the recipes you sent (kept as written, with native tools and an ask step where the
// agent needs your decision), twenty new general recipes, and niche recipes for salons, painters and
// writers, plus new categories. Recipes here replace any earlier recipe with the same id.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });
const native = (name: string) => ({
  name,
  slug: `native:${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
});

const ZENDESK = app("Zendesk", "zendesk");
const SALESFORCE = app("Salesforce", "salesforce");
const SLACK = app("Slack", "slack");
const LINEAR = app("Linear", "linear");
const GITHUB = app("GitHub", "github");
const NOTION = app("Notion", "notion");
const ASHBY = app("Ashby", "ashby");
const BAMBOOHR = app("BambooHR", "bamboohr");
const DOCUSIGN = app("DocuSign", "docusign");
const GMAIL = app("Gmail", "gmail");
const GCAL = app("Google Calendar", "googlecalendar");
const STRIPE = app("Stripe", "stripe");
const XERO = app("Xero", "xero");
const SHEETS = app("Google Sheets", "googlesheets");
const DOCS = app("Google Docs", "googledocs");
const DRIVE = app("Google Drive", "googledrive");
const SHOPIFY = app("Shopify", "shopify");
const GORGIAS = app("Gorgias", "gorgias");
const GOOGLE_ADS = app("Google Ads", "googleads");
const GA4 = app("Google Analytics", "googleanalytics");
const AUTH0 = app("Auth0", "auth0");
const BITWARDEN = app("Bitwarden", "bitwarden");
const SENTRY = app("Sentry", "sentry");
const PRECORO = app("Precoro", "precoro");
const EXA = app("Exa", "exa");
const LINKEDIN = app("LinkedIn", "linkedin");
const HUBSPOT = app("HubSpot", "hubspot");
const GONG = app("Gong", "gong");
const CALENDLY = app("Calendly", "calendly");
const MAILCHIMP = app("Mailchimp", "mailchimp");
const INSTAGRAM = app("Instagram", "instagram");
const FACEBOOK = app("Facebook", "facebook");
const YOUTUBE = app("YouTube", "youtube");
const CANVA = app("Canva", "canva");
const GMAPS = app("Google Maps", "google_maps");
const PAGERDUTY = app("PagerDuty", "pagerduty");
const JIRA = app("Jira", "jira");
const AHREFS = app("Ahrefs", "ahrefs");
const TAVILY = app("Tavily", "tavily");

const TIMER = native("Timer");
const MISSION = native("Mission");
const REACH = native("Reach");
const FORGE = native("Forge");
const KNOWLEDGE = native("Knowledge base");
const PROFILE = native("Business profile");
const CALC = native("Calculator");

export const OWNER_CATEGORIES: RecipeCategory[] = [
  { id: "customer-success", label: "Customer success" },
  { id: "recruiting", label: "Recruiting" },
  { id: "research", label: "Research & content" },
  { id: "access", label: "Access & security" },
  { id: "salons", label: "Salons & beauty" },
  { id: "painters", label: "Painters & trades" },
  { id: "writers", label: "Writers & publishing" },
];

export const OWNER_RECIPES: Recipe[] = [
  // ── Your recipes, kept as written, with the native tools they need ───────────
  {
    category: "customer-success",
    id: "weekly-customer-health-digest",
    steps: [
      "List the top-20 accounts by ARR from Salesforce",
      "Pull ticket volume and CSAT scores per account, week over week",
      "Flag any account with a ticket spike over 100% or a CSAT drop over 1 point",
      "Cross-reference renewal dates and flag anything due within 60 days",
      "Post a ranked digest to #customer-success with recommended CSM actions. If an action needs a decision, ask me first",
    ],
    summary:
      "A ranked weekly digest of your top accounts: ticket spikes, CSAT drops and renewals due soon.",
    title: "Weekly Customer Health Digest",
    toolkits: [SALESFORCE, ZENDESK, SLACK, TIMER],
  },
  {
    category: "customer-success",
    id: "escalate-ticket-to-engineering",
    steps: [
      "Extract the repro steps, customer context and impact from the ticket",
      "Ask me which Linear project and tags to use, if the ticket does not make it clear",
      "Create the Linear issue under that project with the tags",
      "Add the Linear issue URL as an internal note on the Zendesk ticket",
      "Post to #eng-<area> with a two-line summary and the Linear link",
      "Set the Zendesk ticket status to On-Hold, engineering",
    ],
    summary:
      "Turns a support ticket into a tracked engineering issue, with the customer's context kept on the ticket.",
    title: "Escalate a Support Ticket to Engineering",
    toolkits: [ZENDESK, LINEAR, SLACK, KNOWLEDGE],
  },
  {
    category: "recruiting",
    id: "brief-hiring-manager-on-candidate",
    steps: [
      "Fetch the candidate profile: resume, stages and recruiter notes",
      "Identify the fit signals against the role requirements",
      "Identify one or two real gaps worth probing. Do not invent gaps",
      "Propose one validating question the hiring manager can ask",
      "Add the brief as a note on the Ashby candidate",
    ],
    summary:
      "A short brief for the hiring manager: fit, real gaps, and one question to validate them.",
    title: "Brief the Hiring Manager on a Candidate",
    toolkits: [ASHBY, PROFILE],
  },
  {
    category: "recruiting",
    id: "send-offer-hris-signature-note",
    steps: [
      "Ask me which offer template and salary to use, if they are not in the candidate record",
      "Create the candidate in BambooHR at the Offer Sent stage",
      "Send the DocuSign offer envelope with the right template",
      "Draft a warm note from the hiring manager that refers to an interview moment, and leave it in their drafts for a personal pass",
      "Schedule a 48-hour nudge if the envelope is still unsigned",
    ],
    summary:
      "Creates the candidate in your HR system, sends the offer for signature, and leaves a warm note for a personal pass.",
    title: "Send the Offer: HRIS, Signature and a Warm Note",
    toolkits: [BAMBOOHR, DOCUSIGN, GMAIL, TIMER],
  },
  {
    category: "hr",
    id: "new-hire-onboarding",
    steps: [
      "Start the BambooHR onboarding checklist for the role",
      "Invite the new hire to the team and role-specific Slack channels",
      "Create a personalised Notion welcome page with a reading list and goals for the first 90 days",
      "Pair a buddy and send an intro message on Slack. Ask me to confirm the buddy first",
      "Book a Tuesday HR sync in the new hire's calendar",
    ],
    summary:
      "Starts a new hire's onboarding: the checklist, the channels, a welcome page with goals, a buddy and a first meeting.",
    title: "Run a New Hire's Onboarding",
    toolkits: [BAMBOOHR, SLACK, NOTION, GCAL, PROFILE],
  },
  {
    category: "finance",
    id: "reconcile-stripe-payouts-gl",
    steps: [
      "List the week's Stripe payouts with gross and net amounts",
      "Match each payout to a Xero bank transaction by reference and date",
      "Calculate the variance per payout and flag anything over $50",
      "For each flagged item, trace the transaction-level breakdown",
      "Post the weekly variance report to #finance, with journal entries suggested. Do not post the entries",
    ],
    summary:
      "Matches each Stripe payout to a Xero bank transaction, and flags variances over $50 with suggested journal entries.",
    title: "Reconcile Stripe Payouts Against the GL",
    toolkits: [STRIPE, XERO, SLACK, SHEETS, CALC],
  },
  {
    category: "operations",
    id: "route-purchase-order-approver",
    steps: [
      "Fetch the PO: vendor, amount, cost centre and line items",
      "Check it against policy: threshold, vendor allow-list and budget",
      "If it is within policy, route it to the designated approver",
      "If it is over the threshold, draft a clarifying email to the requester, for my review",
      "Ping the approver in Slack with a two-line PO summary",
    ],
    summary:
      "Checks a purchase order against policy and sends it to the right approver, or asks the requester when it is over the threshold.",
    title: "Route a PO to the Right Approver",
    toolkits: [PRECORO, SLACK, GMAIL, PROFILE],
  },
  {
    category: "ecommerce",
    id: "inventory-low-stock",
    steps: [
      "List all Shopify products with current stock and 30-day sales velocity",
      "Calculate days of cover for each SKU and flag any under 14 days",
      "Post the ranked flag list to #ops",
      "Draft restock emails to each SKU's primary supplier, for my review",
      "Flag any SKU with no supplier on record for my review",
    ],
    summary:
      "Ranks the products that will run out within two weeks, and drafts restock emails to their suppliers.",
    title: "Low-Stock Inventory Alerts",
    toolkits: [SHOPIFY, SLACK, GMAIL, SHEETS],
  },
  {
    category: "support",
    id: "triage-ticket-with-order-context",
    steps: [
      "Fetch the Gorgias ticket and identify the customer and their intent",
      "Find the customer's Shopify order and its fulfilment status",
      "Pull the tracking information and detect any delay or stuck shipment",
      "Apply policy: reship, refund or ask for clarification. If policy does not decide it, ask me",
      "Draft the reply in Gorgias for agent review",
    ],
    summary:
      "Reads a support ticket with the customer's order and shipment, and drafts a reply for an agent to review.",
    title: "Triage a Support Ticket With Order Context",
    toolkits: [GORGIAS, SHOPIFY, PROFILE],
  },
  {
    category: "research",
    id: "research-topic-draft-outline",
    steps: [
      "Search for the top recent sources on the topic",
      "Synthesise the shared consensus and the key disagreements",
      "Identify what no source covers. That is the differentiator. Ask me if you cannot find one",
      "Propose four to six sections, each with open questions",
      "Drop the outline in Notion, linked to the source URLs",
    ],
    summary:
      "Finds the recent sources on a topic, sets out where they agree and disagree, and drafts an outline with open questions.",
    title: "Research a Topic and Draft an Outline",
    toolkits: [EXA, NOTION, KNOWLEDGE],
  },
  {
    category: "marketing",
    id: "pause-underperforming-google-ads",
    steps: [
      "List active Google Ads campaigns with seven-day spend and clicks",
      "Pull the GA4 conversion value per campaign",
      "Calculate return on ad spend for each campaign and sort",
      "Pause any campaign under 1.5x return on ad spend. Ask me first if a campaign has spent less than a set minimum",
      "Send me a ranked summary with the pause actions taken",
    ],
    summary:
      "Ranks active campaigns by return on ad spend, pauses the weak ones under 1.5x, and reports what it did.",
    title: "Pause Underperforming Google Ads Campaigns",
    toolkits: [GOOGLE_ADS, GA4, SLACK, TIMER, CALC],
  },
  {
    category: "access",
    id: "onboard-new-employee-access",
    steps: [
      "Create the Auth0 user and assign the role-based groups",
      "Share the Bitwarden collections for the role",
      "Invite the new hire to the team and role Slack channels",
      "Confirm access with a welcome message",
      "Log the provisioning in the identity audit log. Ask me before granting any admin role",
    ],
    summary:
      "Provisions a new employee's accounts, roles, shared vaults and channels, and logs what it set up.",
    title: "Onboard a New Employee's Access",
    toolkits: [AUTH0, BITWARDEN, SLACK, PROFILE],
  },
  {
    category: "engineering",
    id: "investigate-sentry-error-spike",
    steps: [
      "Fetch the Sentry issue: stack trace, frequency and users affected",
      "List the recent deploys to the affected service",
      "Correlate the start of the spike with the deploy times",
      "Identify the file and line in the stack that changed in that deploy",
      "Post a heads-up to the team channel with the rollback command. Do not roll back without my go-ahead",
    ],
    summary:
      "Links an error spike to the deploy that started it, and posts a heads-up with the rollback step.",
    title: "Investigate a Sentry Error Spike",
    toolkits: [SENTRY, GITHUB, SLACK, TIMER],
  },

  // ── Twenty new general recipes ─────────────────────────────────────────────────
  {
    category: "finance",
    id: "board-variance-commentary",
    steps: [
      "Pull the month's actuals and budget by line from Xero and the budget sheet",
      "List every line that moved more than 10% or $5,000",
      "Write a short reason for each, only where the books or the notes support it",
      "Draft the commentary in Google Docs for review, with the open questions marked",
    ],
    summary:
      "Drafts the variance commentary for the board pack from actuals against budget.",
    title: "Board Variance Commentary",
    toolkits: [XERO, SHEETS, DOCS, CALC],
  },
  {
    category: "finance",
    id: "accounts-payable-run",
    steps: [
      "List the approved bills due this week in Xero",
      "Check each supplier's bank details against the supplier record",
      "Prepare the payment batch in a sheet, with the total",
      "Post the batch to #finance for approval. Make no payment until I approve it",
    ],
    summary:
      "Prepares the week's supplier payments from approved bills, for your approval before anything is paid.",
    title: "Accounts Payable Run",
    toolkits: [XERO, GMAIL, SHEETS, SLACK],
  },
  {
    category: "finance",
    id: "weekly-cash-forecast",
    steps: [
      "Pull the bank balance, receivables and payables from Xero",
      "Update the 13-week forecast sheet",
      "Flag any week where the forecast cash falls below your minimum",
      "Post the summary to #finance",
    ],
    summary:
      "Updates the 13-week cash forecast from the bank, the receivables and the payables.",
    title: "Weekly Cash Forecast",
    toolkits: [XERO, SHEETS, SLACK],
  },
  {
    category: "sales",
    id: "inbound-lead-triage",
    steps: [
      "List the new inbound leads from the last day in HubSpot",
      "Score each against the ideal customer profile, with the reasons",
      "Draft a reply for each lead that scores well, for my review",
      "Post the top three to #sales with the reasons",
    ],
    summary:
      "Sorts new inbound leads by fit, and books a call for the strongest.",
    title: "Inbound Lead Triage",
    toolkits: [HUBSPOT, GMAIL, SLACK, PROFILE],
  },
  {
    category: "sales",
    id: "meeting-notes-to-crm",
    steps: [
      "Pull the notes and key moments from the call in Gong",
      "Write the call summary and next steps on the deal in HubSpot",
      "List any objection or competitor the buyer raised",
      "Create the follow-up task on the deal for the owner",
    ],
    summary:
      "Turns a call's recording notes into CRM updates and follow-up tasks.",
    title: "Meeting Notes Into the CRM",
    toolkits: [GONG, HUBSPOT, NOTION],
  },
  {
    category: "sales",
    id: "sales-call-prep-brief",
    steps: [
      "List the calls in the next day from the calendar",
      "Pull the deal history and the last touchpoint from HubSpot",
      "Check the buyer's role and recent activity on LinkedIn",
      "Write a one-page brief in Notion with the goal, the open questions and the next step",
    ],
    summary:
      "A one-page brief before each sales call, from the calendar, the CRM and the buyer's profile.",
    title: "Sales Call Prep Brief",
    toolkits: [GCAL, HUBSPOT, LINKEDIN, NOTION],
  },
  {
    category: "sales",
    id: "renewal-outreach",
    steps: [
      "List contracts renewing in the next 90 days from Salesforce",
      "Pull each account's usage and open issues",
      "Draft a renewal email for each account, for my review",
      "Book a call for each account that replies",
    ],
    summary:
      "Starts renewal conversations 90 days ahead, with the account's usage and history.",
    title: "Renewal Outreach",
    toolkits: [SALESFORCE, GMAIL, GCAL, PROFILE, MISSION],
  },
  {
    category: "customer-success",
    id: "customer-onboarding-checklist",
    steps: [
      "List new customers from the last 14 days from the onboarding page",
      "Check which onboarding steps are done for each",
      "Post any step that is more than three days late to the owner in Slack",
      "Schedule a check-in for customers who have not finished in two weeks",
    ],
    summary:
      "Tracks each new customer through onboarding, and nudges the owner when a step is late.",
    title: "Customer Onboarding Checklist",
    toolkits: [NOTION, SLACK, GCAL],
  },
  {
    category: "customer-success",
    id: "churn-save-offers",
    steps: [
      "List the cancellation requests from the last week in Zendesk",
      "Check each account's plan and history in Salesforce",
      "Draft a save offer that fits the account, for my review",
      "Log each request and its outcome on the account",
    ],
    summary:
      "Drafts a save offer for each customer who asked to cancel, for your approval.",
    title: "Churn Save Offers",
    toolkits: [ZENDESK, SALESFORCE, GMAIL],
  },
  {
    category: "marketing",
    id: "newsletter-list-cleanup",
    steps: [
      "List subscribers with bounces or no opens in the last 180 days",
      "Group them into bounced, inactive and unsubscribed",
      "Propose which to remove, in a sheet, for my approval",
      "Remove nothing until I approve the list",
    ],
    summary:
      "Finds bounced and inactive subscribers, and proposes what to remove.",
    title: "Newsletter List Cleanup",
    toolkits: [MAILCHIMP, SHEETS],
  },
  {
    category: "marketing",
    id: "seo-content-refresh",
    steps: [
      "List pages that lost search position over the last quarter",
      "Check the keywords each page lost and the competitors that replaced it",
      "Propose the update for each page, in a document, for my review",
      "Log the refresh in Notion",
    ],
    summary:
      "Finds the pages losing search position and proposes what to update.",
    title: "SEO Content Refresh",
    toolkits: [AHREFS, DOCS, NOTION],
  },
  {
    category: "marketing",
    id: "event-no-show-follow-up",
    steps: [
      "List the people who booked but did not attend",
      "Draft a short follow-up with the recording or the slides",
      "Send the follow-up to the approved list, after my approval",
      "Record who replied",
    ],
    summary:
      "After an event, follows up with people who booked but did not attend.",
    title: "Event No-Show Follow-Up",
    toolkits: [CALENDLY, MAILCHIMP, GMAIL],
  },
  {
    category: "engineering",
    id: "release-qa-checklist",
    steps: [
      "List the changes merged since the last release",
      "List the open bugs marked for this release in Linear",
      "Write the QA checklist in Notion, with one check for each change",
      "Flag any change with no test, for my review",
    ],
    summary:
      "Builds the pre-release checklist from the merged changes and the open bugs.",
    title: "Release QA Checklist",
    toolkits: [GITHUB, LINEAR, NOTION],
  },
  {
    category: "engineering",
    id: "pull-request-reminders",
    steps: [
      "List open pull requests waiting for review for more than 24 hours",
      "Group them by reviewer",
      "Post a reminder to each reviewer in Slack",
      "Repeat the reminder each day until the pull request is reviewed",
    ],
    summary: "Nudges reviewers about pull requests waiting too long.",
    title: "Pull Request Reminders",
    toolkits: [GITHUB, SLACK, TIMER],
  },
  {
    category: "engineering",
    id: "incident-postmortem-draft",
    steps: [
      "Pull the incident timeline from PagerDuty",
      "List the tickets opened because of the incident in Jira",
      "Draft the postmortem in Notion: impact, timeline, causes and actions",
      "Mark each cause that is not yet confirmed. Ask me to confirm them",
    ],
    summary:
      "Drafts the postmortem from the incident timeline and the tickets it caused.",
    title: "Incident Postmortem Draft",
    toolkits: [PAGERDUTY, JIRA, NOTION],
  },
  {
    category: "recruiting",
    id: "candidate-sourcing",
    steps: [
      "Turn the role's requirements into search criteria",
      "Search for matching people, using Reach where it helps",
      "Add the good matches to the candidate pipeline in Ashby, for my review",
      "Draft an outreach note for each match I approve",
    ],
    summary:
      "Finds people who fit an open role, and adds them to the pipeline for review.",
    title: "Candidate Sourcing",
    toolkits: [LINKEDIN, ASHBY, GMAIL, REACH],
  },
  {
    category: "recruiting",
    id: "interview-scheduling",
    steps: [
      "Get the panel's free times from the calendars",
      "Propose three slots that work for everyone",
      "Send the invitation once I approve the slots",
      "Record the interview on the candidate in Ashby",
    ],
    summary:
      "Finds a time for every interview on the panel, and sends the invite once approved.",
    title: "Interview Scheduling",
    toolkits: [GCAL, GMAIL, ASHBY],
  },
  {
    category: "legal",
    id: "compliance-evidence-collector",
    steps: [
      "List the controls the audit covers from the compliance page",
      "Find the evidence for each control in Drive",
      "List the controls with no evidence, for the owner to supply",
      "Write the evidence index in Notion",
    ],
    summary:
      "Gathers the evidence a compliance control needs, and lists what is missing.",
    title: "Compliance Evidence Collector",
    toolkits: [DRIVE, NOTION, SLACK],
  },
  {
    category: "customer-success",
    id: "renewal-risk-alerts",
    steps: [
      "List accounts renewing in the next 60 days",
      "Check each account's support volume and sentiment",
      "Flag accounts with rising tickets or falling usage",
      "Post the at-risk accounts to #customer-success with the reasons",
    ],
    summary:
      "Warns the owner about accounts at risk of not renewing, with the reasons.",
    title: "Renewal Risk Alerts",
    toolkits: [SALESFORCE, ZENDESK, SLACK],
  },
  {
    category: "hr",
    id: "employee-offboarding",
    steps: [
      "Confirm the leaver and the last working day with HR in BambooHR",
      "Remove the Auth0 access, then the Bitwarden shares, then the Slack access",
      "Log each removal in the identity audit log",
      "Ask me before removing any shared account or admin role",
    ],
    summary: "Removes a leaver's access in order, and records each step.",
    title: "Employee Offboarding",
    toolkits: [BAMBOOHR, AUTH0, BITWARDEN, SLACK],
  },
  {
    category: "content",
    id: "social-post-approvals",
    steps: [
      "Draft a week of posts from the content plan in Notion",
      "Adapt each post to its channel",
      "Send the batch to me for approval",
      "Schedule only the posts I approve",
    ],
    summary:
      "Drafts a week of posts and sends them for approval before they go live.",
    title: "Social Post Approvals",
    toolkits: [INSTAGRAM, FACEBOOK, NOTION, GMAIL],
  },

  // ── Salons ───────────────────────────────────────────────────────────────────
  {
    category: "salons",
    id: "salon-stock-reorder",
    steps: [
      "List product use over the last four weeks from the stock sheet",
      "Work out the days of stock left for each product",
      "Draft a reorder to each supplier for the products under 14 days, for my review",
      "Record each order in the stock sheet",
    ],
    summary: "Tracks product use and drafts reorders before a salon runs out.",
    title: "Salon Product Restock",
    toolkits: [SHEETS, GMAIL, STRIPE],
  },
  {
    category: "salons",
    id: "salon-stylist-commission",
    steps: [
      "Pull the week's card takings by stylist from Stripe and the calendar",
      "Apply each stylist's commission rate from the rates sheet",
      "Flag any booking with no stylist or no payment",
      "Write the commission report to the sheet, for my review before payroll",
    ],
    summary: "Works out each stylist's commission from the week's takings.",
    title: "Stylist Commission Report",
    toolkits: [STRIPE, SHEETS, GCAL],
  },
  {
    category: "salons",
    id: "salon-review-requests",
    steps: [
      "List yesterday's completed appointments",
      "Skip any client who has already reviewed or asked not to be contacted",
      "Draft a short thank-you with the review link",
      "Send the approved requests and record them",
    ],
    summary: "Asks each client for a Google review after their appointment.",
    title: "Salon Review Requests",
    toolkits: [GMAPS, GMAIL, GCAL],
  },
  {
    category: "salons",
    id: "salon-before-after-posts",
    steps: [
      "List this week's appointments with a before and after photo",
      "Check each client has agreed to be shown",
      "Draft a caption and a Canva layout for each post",
      "Schedule only the posts I approve",
    ],
    summary:
      "Plans the week's before-and-after posts from the photos and the appointments.",
    title: "Before and After Post Planner",
    toolkits: [INSTAGRAM, CANVA, GCAL],
  },
  {
    category: "salons",
    id: "salon-package-balances",
    steps: [
      "List the gift cards and packages with a balance",
      "Flag any that expire in the next 60 days",
      "Draft a reminder to each client holding one, for my review",
      "Record each reminder in the balances sheet",
    ],
    summary:
      "Tracks gift cards and prepaid packages, and warns before they expire.",
    title: "Gift Card and Package Balances",
    toolkits: [STRIPE, SHEETS, GMAIL],
  },
  {
    category: "salons",
    id: "salon-new-client-welcome",
    steps: [
      "List the clients who booked their first appointment this week",
      "Draft a welcome with the first-visit details and the cancellation policy",
      "Send the welcome after my approval",
      "Add the client to the regular newsletter if they opted in",
    ],
    summary: "Welcomes each new client, with their first-visit details.",
    title: "New Client Welcome",
    toolkits: [CALENDLY, GMAIL, MAILCHIMP],
  },

  // ── Painters ─────────────────────────────────────────────────────────────────
  {
    category: "painters",
    id: "painter-quote-from-photos",
    steps: [
      "Read the site photos and the measurements from the job folder in Drive",
      "Work out the area to paint and the coats needed",
      "Price the job from the rate sheet, with materials",
      "Draft the quote in Google Docs for my review, with the assumptions listed",
    ],
    summary: "Turns a job's site photos and measurements into a draft quote.",
    title: "Quote From Site Photos",
    toolkits: [DRIVE, SHEETS, DOCS, PROFILE],
  },
  {
    category: "painters",
    id: "painter-materials-order",
    steps: [
      "List the jobs booked for the next two weeks",
      "Work out the paint and materials for each from the job sheet",
      "Total the order by supplier, with the quantities",
      "Draft the order to each supplier for my approval",
    ],
    summary:
      "Works out the materials for each booked job and drafts the order.",
    title: "Paint and Materials Order",
    toolkits: [SHEETS, GMAIL, GCAL],
  },
  {
    category: "painters",
    id: "painter-job-handover",
    steps: [
      "Collect the completion photos from the job folder",
      "Draft the invoice from the agreed quote",
      "Write the care notes for the client, such as drying times and touch-up advice",
      "Send the handover once I approve it",
    ],
    summary:
      "Closes out a finished job: the photos, the invoice and the care notes.",
    title: "Job Handover and Invoice",
    toolkits: [DRIVE, STRIPE, GMAIL, DOCS],
  },
  {
    category: "painters",
    id: "painter-seasonal-maintenance",
    steps: [
      "List past clients whose job is more than a year old",
      "Group them by the type of job",
      "Draft a seasonal check reminder for each group, for my review",
      "Book the replies into the calendar",
    ],
    summary:
      "Reminds past clients when their paint or exterior is due for a check.",
    title: "Seasonal Maintenance Reminders",
    toolkits: [MAILCHIMP, GCAL, SHEETS],
  },
  {
    category: "painters",
    id: "painter-crew-schedule",
    steps: [
      "List the confirmed jobs for the week",
      "Assign each job to a crew by location and availability. Ask me if two jobs clash",
      "Add each job to the calendar",
      "Send each crew member their jobs for the day in Slack",
    ],
    summary: "Plans the crew's week and tells each crew member their jobs.",
    title: "Crew Schedule and Job Updates",
    toolkits: [GCAL, SLACK, SHEETS],
  },
  {
    category: "painters",
    id: "painter-bid-follow-up",
    steps: [
      "List the quotes sent more than five days ago with no reply",
      "Draft a short follow-up for each, referring to the quote",
      "Send the approved follow-ups",
      "Mark any quote with no reply after two follow-ups as lost, for my review",
    ],
    summary: "Follows up on quotes that have not been answered.",
    title: "Quote Follow-Up",
    toolkits: [GMAIL, SHEETS, GCAL],
  },

  // ── Writers ──────────────────────────────────────────────────────────────────
  {
    category: "writers",
    id: "writer-book-launch-checklist",
    steps: [
      "Set the launch checklist from the publication date",
      "Assign the tasks: review copies, the newsletter, the posts and the events",
      "Schedule the key dates in the calendar",
      "List the readers who asked to hear about the launch",
    ],
    summary:
      "Builds the launch plan for a book from its date: the tasks, the reviewers and the reader list.",
    title: "Book Launch Checklist",
    toolkits: [NOTION, GCAL, MAILCHIMP],
  },
  {
    category: "writers",
    id: "writer-editorial-calendar",
    steps: [
      "List the pieces in progress and their deadlines",
      "Match each piece to the markets it can go to",
      "Lay out the month in the calendar sheet",
      "Post the plan to Notion for review",
    ],
    summary:
      "Plans the next month of pieces, with the deadlines and the markets for each.",
    title: "Editorial Calendar",
    toolkits: [SHEETS, NOTION, GCAL],
  },
  {
    category: "writers",
    id: "writer-reader-feedback-digest",
    steps: [
      "Collect the reader replies from the last month",
      "Group them into themes, with the count for each",
      "Pick out the quotes worth using, with permission",
      "Write the digest in Google Docs for my review",
    ],
    summary:
      "Groups reader replies and comments into themes for the next piece.",
    title: "Reader Feedback Digest",
    toolkits: [GMAIL, SHEETS, DOCS],
  },
  {
    category: "writers",
    id: "writer-review-outreach",
    steps: [
      "Search for reviewers who cover the book's genre",
      "Add each reviewer to the outreach sheet with their contact and recent reviews",
      "Draft a personal pitch for each, for my review",
      "Send only the pitches I approve, and log each send",
    ],
    summary: "Finds reviewers for a book and drafts each pitch for approval.",
    title: "Book Review Outreach",
    toolkits: [GMAIL, SHEETS, TAVILY],
  },
  {
    category: "writers",
    id: "writer-royalty-reconciliation",
    steps: [
      "Read the royalty statements from the publishers' folder in Drive",
      "Match each statement's sales to the sales records in the sheet",
      "Flag any statement that is short by more than 2%",
      "Draft the query to the publisher, for my review",
    ],
    summary:
      "Checks each royalty statement against the sales records, and flags any gap.",
    title: "Royalty Statement Check",
    toolkits: [SHEETS, DRIVE, GMAIL],
  },
  {
    category: "writers",
    id: "writer-chapter-research",
    steps: [
      "Search for sources on the chapter's topics",
      "Save the sources and their key quotes in the chapter's folder in Drive",
      "List every factual claim in the draft that has no source",
      "Write the research pack in Notion for my review",
    ],
    summary:
      "Gathers sources for a chapter, and lists every claim that needs one.",
    title: "Chapter Research Pack",
    toolkits: [TAVILY, DRIVE, NOTION],
  },

  // ── Creators and services: more ─────────────────────────────────────────────
  {
    category: "creators",
    id: "creator-sponsor-invoicing",
    steps: [
      "List the sponsored posts that have gone live this month",
      "Draft the invoice from the agreed rate",
      "Send the invoice after I approve it",
      "Record the invoice and its due date in the sheet",
    ],
    summary: "Drafts the invoice for a sponsored post once it has gone live.",
    title: "Sponsor Invoices",
    toolkits: [STRIPE, SHEETS, GMAIL],
  },
  {
    category: "creators",
    id: "creator-comment-replies",
    steps: [
      "List the most-liked and most-recent comments from the last day",
      "Group them: questions, praise, criticism",
      "Draft a reply for each question and praise, in your voice",
      "Post only the replies I approve",
    ],
    summary: "Drafts replies to the comments that matter most, in your voice.",
    title: "Comment Reply Batches",
    toolkits: [YOUTUBE, INSTAGRAM],
  },
  {
    category: "creators",
    id: "creator-collab-outreach",
    steps: [
      "Search for creators in your niche whose audience overlaps yours",
      "Check each one's recent work and audience size",
      "Draft a personal first message for each, for my review",
      "Send only the messages I approve",
    ],
    summary:
      "Finds creators whose audience fits yours, and drafts the first message.",
    title: "Collaboration Outreach",
    toolkits: [LINKEDIN, INSTAGRAM, GMAIL, REACH],
  },
  {
    category: "services",
    id: "trade-job-photos-to-invoice",
    steps: [
      "Collect the photos and notes from the job folder",
      "Draft the invoice from the quote",
      "Send the invoice after I approve it",
      "Record the payment when it arrives",
    ],
    summary: "Turns a finished job's photos and notes into an invoice.",
    title: "Job Photos to Invoice",
    toolkits: [DRIVE, STRIPE, GMAIL],
  },
  {
    category: "services",
    id: "trade-warranty-follow-up",
    steps: [
      "List jobs whose warranty ends in the next 30 days",
      "Draft a check-in for each client",
      "Send the approved check-ins",
      "Book any follow-up visit into the calendar",
    ],
    summary:
      "Checks in with clients near the end of their workmanship warranty.",
    title: "Warranty Follow-Up",
    toolkits: [SHEETS, GMAIL, GCAL],
  },
  {
    category: "services",
    id: "trade-seasonal-promotion",
    steps: [
      "List the past clients by the type of job they had",
      "Draft the seasonal offer for each group, for my review",
      "Schedule the send after I approve the offer",
      "Record the results in the promotions sheet",
    ],
    summary:
      "Plans a seasonal offer to past clients, with its timing and its message.",
    title: "Seasonal Promotion",
    toolkits: [MAILCHIMP, FACEBOOK, SHEETS],
  },

  // ── Filling out the new categories ─────────────────────────────────────────────
  {
    category: "recruiting",
    id: "reference-check-summary",
    steps: [
      "Fetch the reference notes from the candidate record in Ashby",
      "Summarise what each reference said, against the role requirements",
      "Flag any answer that contradicts the interview notes",
      "Add the summary as a note on the candidate",
    ],
    summary: "Summarises the reference calls for a candidate against the role.",
    title: "Reference Check Summary",
    toolkits: [ASHBY, GMAIL],
  },
  {
    category: "research",
    id: "customer-interview-synthesis",
    steps: [
      "Collect the interview notes from the research folder in Drive",
      "Group the findings into themes, with the number of interviews behind each",
      "Pick the quotes that support each theme, with permission",
      "Write the synthesis in Notion for the product review",
    ],
    summary:
      "Turns interview notes into the themes and the quotes behind them.",
    title: "Customer Interview Synthesis",
    toolkits: [DOCS, DRIVE, NOTION],
  },
  {
    category: "research",
    id: "market-sizing-brief",
    steps: [
      "Search for published figures on the market and its segments",
      "Build the estimate in a sheet, with every assumption listed",
      "Flag any figure that rests on a single source",
      "Write the brief in Google Docs for my review",
    ],
    summary:
      "Estimates the size of a market from public sources, with the assumptions shown.",
    title: "Market Sizing Brief",
    toolkits: [TAVILY, SHEETS, DOCS, FORGE],
  },
  {
    category: "research",
    id: "literature-digest",
    steps: [
      "Search for new papers and reports on the followed topics this week",
      "Summarise each in two sentences, with its source",
      "Rank them by how much they change what we know",
      "Post the digest to Notion",
    ],
    summary:
      "Summarises the week's new papers and reports on the topics you follow.",
    title: "Weekly Literature Digest",
    toolkits: [EXA, NOTION],
  },
  {
    category: "research",
    id: "survey-analysis",
    steps: [
      "Read the survey responses from the sheet",
      "Calculate the results for each question, with the sample size",
      "Highlight the answers that differ most between groups",
      "Write the findings in Google Docs, noting any small sample",
    ],
    summary:
      "Analyses survey responses, and reports the answers that matter most.",
    title: "Survey Analysis",
    toolkits: [SHEETS, DOCS],
  },
  {
    category: "access",
    id: "quarterly-access-review",
    steps: [
      "List each person's access in Auth0 and the shared vaults in Bitwarden",
      "Compare each person's access with their current role",
      "Flag access the role no longer needs",
      "Write the review to a sheet for each manager to confirm",
    ],
    summary: "Lists who has access to what, and flags access no longer needed.",
    title: "Quarterly Access Review",
    toolkits: [AUTH0, BITWARDEN, SLACK, SHEETS],
  },
  {
    category: "access",
    id: "contractor-access-expiry",
    steps: [
      "List contractors whose contract ends in the next 14 days",
      "Check their access in Auth0 and Slack",
      "Warn the manager about the access that is about to end",
      "Remove access only for contracts that have ended, after my approval",
    ],
    summary:
      "Finds contractor access that is about to expire, and removes what has ended.",
    title: "Contractor Access Expiry",
    toolkits: [AUTH0, SLACK, GCAL],
  },
  {
    category: "access",
    id: "shared-password-rotation",
    steps: [
      "List shared credentials older than 90 days in Bitwarden",
      "Group them by owner",
      "Schedule a rotation reminder for each owner in the calendar",
      "Post the list to #it-security",
    ],
    summary:
      "Lists the shared credentials due for rotation, and schedules the change.",
    title: "Shared Password Rotation",
    toolkits: [BITWARDEN, GCAL, SLACK],
  },
  {
    category: "access",
    id: "device-enrolment-checklist",
    steps: [
      "Confirm the device and its owner",
      "Add the device to the device checklist in Notion",
      "Check the security settings the policy requires",
      "Record the enrolment and notify the owner in Slack",
    ],
    summary: "Runs the checklist for a new device, and records what is done.",
    title: "New Device Enrolment",
    toolkits: [AUTH0, BITWARDEN, SLACK, NOTION],
  },
];
