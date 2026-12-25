// Business-grade versions of startup and freight recipes. Each keeps the id of the first-draft recipe it
// replaces, so it takes that recipe's place in the catalogue.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });
const GMAIL = app("Gmail", "gmail");
const CAL = app("Google Calendar", "googlecalendar");
const SHEETS = app("Google Sheets", "googlesheets");
const DOCS = app("Google Docs", "googledocs");
const DRIVE = app("Google Drive", "googledrive");
const HUBSPOT = app("HubSpot", "hubspot");
const CALENDLY = app("Calendly", "calendly");
const SLACK = app("Slack", "slack");
const QUICKBOOKS = app("QuickBooks", "quickbooks");
const STRIPE = app("Stripe", "stripe");
const NOTION = app("Notion", "notion");
const MAILCHIMP = app("Mailchimp", "mailchimp");
const INTERCOM = app("Intercom", "intercom");
const ZENDESK = app("Zendesk", "zendesk");
const GITHUB = app("GitHub", "github");
const LINEAR = app("Linear", "linear");
const JIRA = app("Jira", "jira");
const GREENHOUSE = app("Greenhouse", "greenhouse");
const PAGERDUTY = app("PagerDuty", "pagerduty");
const BREX = app("Brex", "brex");
const TWILIO = app("Twilio", "twilio");

export const BUSINESS4_CATEGORIES: RecipeCategory[] = [
  { id: "startups", label: "Startups & SaaS" },
  { id: "freight", label: "Freight & shipping" },
];

export const BUSINESS4_RECIPES: Recipe[] = [
  {
    approval:
      "Each message is written from the founder's or the success lead's account and reviewed before it is sent.",
    category: "startups",
    escalation:
      "A trial that shows strong activity but has no owner is assigned to a human within a day.",
    id: "startups-trial-to-paid-nudges",
    kpi: "Trials converted to paid, and days from trial start to conversion.",
    steps: [
      "List trial accounts with activity this week but no upgrade.",
      "Draft a message that points to the feature the account already uses most.",
      "Send the draft to the success lead for review.",
      "On approval, email the account owner the upgrade offer.",
      "Offer a short call to any account with high activity and no reply in three days.",
    ],
    summary:
      "Nudge each active trial toward a paid plan, with a message that names the feature they already use.",
    title: "Trial to paid nudges",
    toolkits: [HUBSPOT, GMAIL, CALENDLY],
    trigger: "Daily, for trials with activity in the last seven days.",
  },
  {
    approval:
      "Each outreach to a churn-risk account is sent by the customer success owner, not automatically.",
    category: "startups",
    escalation:
      "An account with a critical drop goes to the customer success owner the same day for a call.",
    id: "startups-churn-risk-alerts",
    kpi: "Churned accounts that were saved after an alert.",
    steps: [
      "Compare each account's usage with the previous month.",
      "List accounts whose usage fell by more than half.",
      "Post the list to the customer success channel with the account owner.",
      "Record the outcome of each review in HubSpot.",
    ],
    summary:
      "Flag accounts whose usage has dropped sharply, so the owner can reach them before they cancel.",
    title: "Churn risk alerts",
    toolkits: [HUBSPOT, SLACK],
    trigger: "Weekly, on Monday morning.",
  },
  {
    approval:
      "Onboarding emails are approved by the product lead; the schedule runs automatically once approved.",
    category: "startups",
    escalation:
      "A user who is inactive for five days is passed to a success manager by email, not left in the sequence.",
    id: "startups-onboarding-sequence",
    kpi: "Users who complete setup in their first week.",
    steps: [
      "Send the day-one guide to each new user.",
      "Send a day-three check-in that asks what they are trying to do.",
      "Offer a call on day seven to any user who has not completed setup.",
      "Stop the sequence for each user as soon as setup is complete.",
    ],
    summary:
      "Walk each new user through setup over their first week, with a call offered to anyone still stuck.",
    title: "Onboarding sequence",
    toolkits: [INTERCOM, GMAIL],
    trigger: "When a new user signs up.",
  },
  {
    approval:
      "Each ticket's priority is set by a support lead for anything touching billing or security.",
    category: "startups",
    escalation:
      "A ticket about data loss or an outage is paged to the on-call engineer at once.",
    id: "startups-support-ticket-triage",
    kpi: "Urgent tickets first-responded to within 30 minutes.",
    steps: [
      "Read each new support ticket and classify it: billing, bug, how-to, or security.",
      "Set the priority and route it to the right team.",
      "Alert the on-call channel for any urgent ticket.",
      "Confirm to the customer that the ticket is with the right team.",
    ],
    summary:
      "Sort each support ticket by urgency and route it to the right team, with urgent ones alerted at once.",
    title: "Support ticket triage",
    toolkits: [ZENDESK, SLACK],
    trigger: "As each support ticket arrives.",
  },
  {
    approval:
      "Each reproduction is confirmed by a support engineer before an issue is opened.",
    category: "startups",
    escalation:
      "A report that cannot be reproduced is returned to the customer with the questions the engineer needs answered.",
    id: "startups-bug-report-intake",
    kpi: "Bug reports turned into reproducible issues within one working day.",
    steps: [
      "Read the bug report and extract the steps, the version and the environment.",
      "Create the issue with the reproduction steps and the affected customers.",
      "Post the issue to the engineering channel for the owning team.",
      "Tell the customer the issue number and when to expect an update.",
    ],
    summary:
      "Turn each customer bug report into a tracked issue with clear reproduction steps for the owning team.",
    title: "Bug report intake",
    toolkits: [GITHUB, SLACK, LINEAR],
    trigger: "When a bug report is submitted.",
  },
  {
    approval:
      "Release notes are reviewed by the product lead before they are published or emailed.",
    category: "startups",
    escalation:
      "A release with a breaking change is flagged to the success team before the notes go out.",
    id: "startups-release-notes",
    kpi: "Customers who open each release note, and support questions about new releases.",
    steps: [
      "Collect the merged changes since the last release.",
      "Write the notes from the template, grouped by customer impact.",
      "Send the draft to the product lead for review.",
      "On approval, publish the notes and email them to the changelog list.",
    ],
    summary:
      "Turn merged changes into customer-facing release notes, grouped by impact and reviewed before they go out.",
    title: "Release notes",
    toolkits: [GITHUB, GMAIL, NOTION],
    trigger: "When a release is tagged.",
  },
  {
    approval: "The founder approves every investor update before it is sent.",
    category: "startups",
    escalation:
      "A metric that moved sharply in either direction is flagged to the founder before the draft is written.",
    id: "startups-investor-update",
    kpi: "Investor updates sent by the agreed day, with no corrections needed.",
    steps: [
      "Pull the key metrics for the month: revenue, growth, burn and runway.",
      "Write the update from the template, with wins, misses and the asks.",
      "Send the draft to the founder for approval.",
      "On approval, email the update to the investor list.",
    ],
    summary:
      "Send investors a monthly update with the metrics, wins, misses and the asks, approved by the founder first.",
    title: "Investor update",
    toolkits: [SHEETS, DOCS, GMAIL],
    trigger: "On the second working day of each month.",
  },
  {
    approval:
      "Each candidate's move to the next stage is confirmed by the hiring manager.",
    category: "startups",
    escalation:
      "A candidate waiting more than five days for feedback is chased by the recruiter, not left in the queue.",
    id: "startups-hiring-pipeline",
    kpi: "Candidates given feedback within three working days of each stage.",
    steps: [
      "Read each candidate's stage change in Greenhouse.",
      "Notify the hiring manager of the candidates who need a decision.",
      "Email the candidate their next step and the expected timing.",
      "Record the decision and its reason in the pipeline.",
    ],
    summary:
      "Move each candidate through the stages, with the hiring manager notified and the candidate told their next step.",
    title: "Hiring pipeline",
    toolkits: [GREENHOUSE, SLACK, GMAIL],
    trigger: "When a candidate's stage changes in the pipeline.",
  },
  {
    approval:
      "Each booking is confirmed by the account executive before the prospect is invited.",
    category: "startups",
    escalation:
      "A demo request from a prospect outside the target market is answered with a self-serve link, not a call.",
    id: "startups-sales-demo-bookings",
    kpi: "Demos held per qualified lead, and demo-to-trial rate.",
    steps: [
      "Offer the prospect demo slots from the account executive's calendar.",
      "Confirm the booking and send the calendar invite.",
      "Email the prep material and the questions to think about.",
      "Log the demo on the HubSpot deal.",
    ],
    summary:
      "Book qualified prospects into demos, with a confirmed slot and prep material sent in advance.",
    title: "Sales demo bookings",
    toolkits: [CALENDLY, HUBSPOT, GMAIL],
    trigger: "When a qualified lead asks for a demo.",
  },
  {
    approval:
      "Any overage invoice or plan change is approved by the finance lead before the customer is told.",
    category: "startups",
    escalation:
      "A customer over their limit by more than fifty percent is contacted by the account owner before billing.",
    id: "startups-usage-based-billing-alerts",
    kpi: "Overage revenue collected, and billing disputes raised.",
    steps: [
      "Compare each customer's usage with their plan limit in Stripe.",
      "List customers over their limit this month.",
      "Post the overages to the finance channel for review.",
      "Email the customer the upgrade offer once the finance lead approves.",
    ],
    summary:
      "Show finance every customer over their plan limit, and offer the upgrade before the overage is billed.",
    title: "Usage-based billing alerts",
    toolkits: [STRIPE, SLACK, GMAIL],
    trigger: "Daily, after usage is recorded.",
  },
  {
    approval:
      "Each theme is confirmed by the product lead before it goes into the roadmap review.",
    category: "startups",
    escalation:
      "A request from a top account is raised to the product lead on the day it arrives.",
    id: "startups-feature-request-triage",
    kpi: "Requests linked to a theme and reviewed each week.",
    steps: [
      "Read each new feature request from support and sales.",
      "Tag each request by theme and by the account that asked.",
      "Post the weekly top themes to the product channel.",
      "Link each request to any existing issue.",
    ],
    summary:
      "Collect feature requests from support and sales, grouped by theme and by the accounts asking for them.",
    title: "Feature request triage",
    toolkits: [NOTION, SLACK, LINEAR],
    trigger: "Weekly, for requests logged that week.",
  },
  {
    approval:
      "Each changelog email is approved by the product lead before it is sent to users.",
    category: "startups",
    escalation:
      "A change that affects billing is sent separately by the account team, not in the newsletter.",
    id: "startups-changelog-emails",
    kpi: "Clicks on the changelog and feature adoption after each release.",
    steps: [
      "Draft the monthly update from the changelog.",
      "Send the draft to the product lead for approval.",
      "On approval, send it to active users in Mailchimp.",
      "Report opens and clicks to the product team the next week.",
    ],
    summary:
      "Send active users a monthly product update from the changelog, approved before it goes out.",
    title: "Changelog emails",
    toolkits: [MAILCHIMP, GMAIL, NOTION],
    trigger: "On the first working day of each month.",
  },
  {
    approval:
      "Every status update is approved by the incident commander before it is posted.",
    category: "startups",
    escalation:
      "A major incident with no update for thirty minutes is escalated to the incident commander.",
    id: "startups-incident-status-updates",
    kpi: "Time from incident start to first customer update.",
    steps: [
      "Read the incident status from PagerDuty.",
      "Draft the customer update: what we know, what we are doing, and when the next update is.",
      "Send the draft to the incident commander for approval.",
      "On approval, post to the status channel and email affected customers.",
    ],
    summary:
      "Keep customers informed during an incident, with each update approved and posted on a fixed rhythm.",
    title: "Incident status updates",
    toolkits: [PAGERDUTY, SLACK, GMAIL],
    trigger: "When an incident is declared.",
  },
  {
    approval:
      "Each referral agreement is confirmed by the partnerships lead before the partner is paid.",
    category: "startups",
    escalation:
      "A referred deal with no status change for thirty days is raised to the partnerships lead.",
    id: "startups-partner-referral-tracking",
    kpi: "Partner-referred deals closed, and partner payouts on time.",
    steps: [
      "Log each referral from a partner against its HubSpot deal.",
      "Update the stage of each referred deal.",
      "Email the partner each time a referred deal is won.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Track every partner referral through to a closed deal, and tell the partner each time one is won.",
    title: "Partner referral tracking",
    toolkits: [HUBSPOT, GMAIL],
    trigger:
      "When a referral is received, and when a referred deal changes stage.",
  },
  {
    approval:
      "Every expense is approved by the budget owner before it is paid from the company card.",
    category: "startups",
    escalation:
      "An expense over the limit, or with no receipt, is returned to the requester.",
    id: "startups-expense-approvals",
    kpi: "Expenses approved within one working day.",
    steps: [
      "Read each expense request from the team channel with its receipt.",
      "Check it against the budget and the spending policy.",
      "Send requests above the limit to the budget owner for approval.",
      "Post approved expenses to QuickBooks and notify the requester.",
    ],
    summary:
      "Approve team expenses against budget and policy, route the large ones, and record every decision.",
    title: "Expense approvals",
    toolkits: [BREX, SLACK, QUICKBOOKS],
    trigger: "As each expense request is submitted.",
  },
  {
    approval:
      "The board pack is checked by the CFO before it goes to directors.",
    category: "startups",
    escalation:
      "A metric with no owner or source figure is marked as incomplete rather than estimated.",
    id: "startups-board-pack-assembly",
    kpi: "Board packs sent five working days before each meeting.",
    steps: [
      "Pull the monthly metrics for revenue, cash, hiring and product.",
      "Fill the board template with the figures and the commentary.",
      "Send the draft to the CFO for checking.",
      "On approval, email the pack to directors five working days before the meeting.",
    ],
    summary:
      "Assemble the monthly board pack from the metrics, checked by the CFO and sent to directors on time.",
    title: "Board pack assembly",
    toolkits: [SHEETS, DOCS, GMAIL],
    trigger: "Ten working days before each board meeting.",
  },
  {
    approval:
      "Each check-in is booked by the account owner, and any escalation is a call, not an email.",
    category: "startups",
    escalation:
      "A key account with a falling health score is booked for an account owner call within the week.",
    id: "startups-customer-success-check-ins",
    kpi: "Key accounts reviewed each quarter, and renewal rate.",
    steps: [
      "List key accounts due a quarterly business review.",
      "Offer each account owner slots in their calendar.",
      "Send the customer the review agenda ahead of the call.",
      "Record the review's outcomes and next steps in HubSpot.",
    ],
    summary:
      "Book quarterly business reviews with key accounts, with an agenda sent in advance and outcomes recorded.",
    title: "Customer success check-ins",
    toolkits: [HUBSPOT, CALENDLY, GMAIL],
    trigger: "Monthly, for key accounts due a quarterly review.",
  },
  {
    approval:
      "Any change to pricing is approved by the founder before the alert is shared.",
    category: "startups",
    escalation:
      "A competitor cutting price by more than twenty percent is raised to the founder the same day.",
    id: "startups-pricing-page-change-alerts",
    kpi: "Pricing changes reviewed by the team within a day.",
    steps: [
      "Read the change notice for each tracked competitor.",
      "Compare the new prices with ours.",
      "Post the change and our suggested response to the product channel.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Tell the team the day a competitor changes its pricing, with a comparison and a suggested response.",
    title: "Pricing page change alerts",
    toolkits: [GMAIL, SLACK],
    trigger: "When a tracked competitor's pricing change is detected.",
  },
  {
    approval:
      "Every rejection is approved by the recruiter; the template is reviewed each quarter.",
    category: "startups",
    escalation:
      "A candidate who asks for feedback is sent it by the recruiter, not the template.",
    id: "startups-candidate-rejection-emails",
    kpi: "Candidates notified within two working days of the decision.",
    steps: [
      "List candidates rejected today in Greenhouse.",
      "Send each the approved rejection template, with their name and role.",
      "Log the notice against the candidate.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Send every candidate who is not progressing a prompt, respectful rejection within two working days.",
    title: "Candidate rejection emails",
    toolkits: [GREENHOUSE, GMAIL],
    trigger: "Each working day, for decisions made the day before.",
  },
  {
    approval:
      "The sprint summary is reviewed by the engineering lead before it is posted.",
    category: "startups",
    escalation:
      "A sprint with more than a third of its work unfinished is flagged to the engineering lead as at risk.",
    id: "startups-sprint-review-summary",
    kpi: "Sprint commitments completed, and carry-over between sprints.",
    steps: [
      "Pull the completed and unfinished issues from Jira for the sprint.",
      "Write the summary: what shipped, what did not, and why.",
      "Send the summary to the engineering lead for review.",
      "Post it to the team channel after review.",
    ],
    summary:
      "Post a sprint summary of what shipped and what did not, with the reasons, after the engineering lead's review.",
    title: "Sprint review summary",
    toolkits: [JIRA, SLACK, NOTION],
    trigger: "On the last working day of each sprint.",
  },
  {
    approval:
      "Each shipment booking is confirmed to the customer by the operations lead for anything non-standard.",
    category: "freight",
    escalation:
      "A booking with missing cargo details is held and the customer is asked to complete it.",
    id: "freight-shipment-booking-confirmations",
    kpi: "Bookings confirmed within two hours, and booking errors per month.",
    steps: [
      "Read each new booking from the booking form.",
      "Check the cargo, the origin, the destination and the dates are complete.",
      "Email the customer the booking details and the reference.",
      "Add the shipment to the shipment sheet.",
    ],
    summary:
      "Confirm each booking with the customer within two hours, with a check that the cargo details are complete.",
    title: "Shipment booking confirmations",
    toolkits: [GMAIL, SHEETS],
    trigger: "As each booking is received.",
  },
  {
    approval:
      "Each proof of delivery is filed automatically; disputes are raised by the operations lead.",
    category: "freight",
    escalation:
      "A delivery with a signature that is missing or unclear is raised to the carrier the same day.",
    id: "freight-proof-of-delivery-filing",
    kpi: "Proofs of delivery filed and sent within one working day.",
    steps: [
      "Find the signed proof-of-delivery email for each completed shipment.",
      "Save it to the shipment's folder with the date and reference.",
      "Email the customer the proof of delivery.",
      "Flag any shipment with no proof of delivery after two days.",
    ],
    summary:
      "File each signed proof of delivery against its shipment and send it to the customer within a day.",
    title: "Proof of delivery filing",
    toolkits: [GMAIL, DRIVE],
    trigger: "When a delivery is confirmed by the carrier.",
  },
  {
    approval:
      "Each checklist is reviewed by the customs broker before the shipment is released.",
    category: "freight",
    escalation:
      "A shipment departing in under 48 hours with a missing customs document is escalated to the broker by phone.",
    id: "freight-customs-document-checklist",
    kpi: "Shipments that clear customs first time.",
    steps: [
      "List shipments departing in the next two days.",
      "Check each shipment's commercial invoice, packing list and licences are complete.",
      "Send the broker the gaps for each shipment.",
      "Record the broker's confirmation before release.",
    ],
    summary:
      "Check every departing shipment's customs paperwork is complete before it leaves, and send the broker any gaps.",
    title: "Customs document checklist",
    toolkits: [GMAIL, SHEETS, SLACK],
    trigger: "Daily, for shipments departing within two days.",
  },
  {
    approval:
      "Each customer notice is sent by the account manager with the revised date.",
    category: "freight",
    escalation:
      "A shipment running more than three days late is raised to the operations lead, with a recovery plan.",
    id: "freight-late-delivery-alerts",
    kpi: "Late shipments the customer hears about before they ask.",
    steps: [
      "Find shipments past their estimated arrival.",
      "Text the customer the revised estimate and the reason.",
      "Log the notice against the shipment.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Tell the customer about a late shipment before they ask, with the reason and a revised estimate.",
    title: "Late delivery alerts",
    toolkits: [TWILIO, GMAIL, SHEETS],
    trigger: "Daily, for shipments past their estimated arrival.",
  },
  {
    approval:
      "Each rate change is approved by the procurement lead before it goes into a quote.",
    category: "freight",
    escalation:
      "A lane where a carrier's rate rose more than ten percent is flagged to procurement the same week.",
    id: "freight-carrier-rate-comparison",
    kpi: "Cost per shipment on each lane, against last quarter.",
    steps: [
      "Collect each carrier's rate card for every active lane.",
      "Enter the rates in the comparison sheet by lane and weight band.",
      "Highlight the cheapest carrier per lane and any increase over ten percent.",
      "Send the recommendations to the procurement lead.",
    ],
    summary:
      "Compare carrier rates by lane each week, and recommend the cheapest option with the increases flagged.",
    title: "Carrier rate comparison",
    toolkits: [SHEETS, GMAIL],
    trigger: "Weekly, when rate cards are received.",
  },
  {
    approval:
      "Each dispute is settled by the finance lead; any credit note is approved before it is issued.",
    category: "freight",
    escalation:
      "A dispute over the threshold, or open for ten days, goes to the finance lead.",
    id: "freight-invoice-dispute-handling",
    kpi: "Disputes resolved within ten working days, and value recovered.",
    steps: [
      "Create a dispute record with the invoice, the shipment and the amount in question.",
      "Email the carrier the evidence: the booking, the proof of delivery and the rate.",
      "Chase the carrier after five working days.",
      "Record the outcome and any credit agreed.",
    ],
    summary:
      "Log every freight invoice dispute, send the evidence to the carrier, and track each one to a resolution.",
    title: "Invoice dispute handling",
    toolkits: [QUICKBOOKS, GMAIL, SLACK],
    trigger: "When a freight invoice is disputed.",
  },
  {
    approval:
      "The pick report is reviewed by the warehouse manager before it goes to management.",
    category: "freight",
    escalation:
      "A shift with picks more than a fifth below the daily target is flagged to the warehouse manager.",
    id: "freight-warehouse-pick-reports",
    kpi: "Picks per hour, and orders dispatched on the day.",
    steps: [
      "Pull the day's picks and dispatches from the warehouse system.",
      "Update the dispatch sheet with picks per shift and orders dispatched.",
      "Post the summary to the operations channel.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Share each day's picks and dispatches with the operations team, with shifts below target flagged.",
    title: "Warehouse pick reports",
    toolkits: [SHEETS, SLACK],
    trigger: "At the end of each day shift.",
  },
  {
    approval:
      "Each route is confirmed by the dispatcher before it is sent to the driver.",
    category: "freight",
    escalation:
      "A driver who does not acknowledge the route within 15 minutes is called by the dispatcher.",
    id: "freight-driver-schedules",
    kpi: "Routes acknowledged on time, and routes completed without change.",
    steps: [
      "Build each driver's route for the day from the confirmed shipments.",
      "Check the route against the drivers' hours and vehicle capacity.",
      "Send each driver their route and collection times once the dispatcher confirms.",
      "Record the driver's acknowledgement.",
    ],
    summary:
      "Build each driver's route within their hours and capacity, and send it to them once the dispatcher confirms.",
    title: "Driver schedules",
    toolkits: [CAL, TWILIO, SHEETS],
    trigger: "Each evening, for the next day's routes.",
  },
  {
    approval:
      "Each update is sent by the account manager; the automated notice only reports tracking events.",
    category: "freight",
    escalation:
      "A shipment with a damage or exception event is raised to the account manager before the customer is told.",
    id: "freight-customer-shipment-updates",
    kpi: "Customers who receive every milestone update.",
    steps: [
      "Read each tracking event from the carrier.",
      "Send the customer the milestone update for pickup, transit and delivery.",
      "Log the notification against the shipment.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Send customers a short update at pickup, in transit and on delivery, with any exception raised first.",
    title: "Customer shipment updates",
    toolkits: [GMAIL, TWILIO, SHEETS],
    trigger: "When a tracking milestone is recorded.",
  },
  {
    approval:
      "Any demurrage invoice is approved by the operations lead before it is passed to the customer.",
    category: "freight",
    escalation:
      "A container with demurrage running is escalated to the operations lead the same day, with the options.",
    id: "freight-demurrage-alerts",
    kpi: "Demurrage charges avoided, and containers collected within free time.",
    steps: [
      "List containers within two days of their free-time end.",
      "Send the account owner the list with the charges that would apply.",
      "Email the customer the options to collect or to extend.",
      "Record the decision and the collection date.",
    ],
    summary:
      "Warn the account owner and the customer before a container starts incurring demurrage, with the options spelled out.",
    title: "Demurrage alerts",
    toolkits: [SHEETS, SLACK, GMAIL],
    trigger: "Daily, for containers within two days of free-time end.",
  },
  {
    approval:
      "Each quote is approved by the sales lead before it is sent, when the margin is below the floor.",
    category: "freight",
    escalation:
      "A request with no weight, dimensions or origin is returned for completion before it is priced.",
    id: "freight-freight-quote-requests",
    kpi: "Quotes sent within four hours of the request.",
    steps: [
      "Read the quote request and check the weight, dimensions, origin and destination.",
      "Price the shipment from the rate card for the lane.",
      "Send the quote to the sales lead for approval if the margin is below the floor.",
      "Email the quote to the customer and follow up after two days.",
    ],
    summary:
      "Price each freight request from the rate card within four hours, with approval when the margin is thin.",
    title: "Freight quote requests",
    toolkits: [HUBSPOT, GMAIL, SHEETS],
    trigger: "When a freight quote request is received.",
  },
  {
    approval:
      "Each duty re-invoice is checked against the customs statement before it is sent to the importer.",
    category: "freight",
    escalation:
      "A duty figure that does not match the customs statement is queried with the broker before re-invoicing.",
    id: "freight-customs-duty-invoices",
    kpi: "Duties re-invoiced within five working days of the statement.",
    steps: [
      "Read the duty and tax statement from the customs broker.",
      "Create the re-invoice for each importer with the duty and the handling fee.",
      "Check the totals against the statement before sending.",
      "Email the importer the invoice and log it in QuickBooks.",
    ],
    summary:
      "Re-invoice duties and taxes to each importer within five working days, checked against the customs statement.",
    title: "Customs duty invoices",
    toolkits: [QUICKBOOKS, GMAIL],
    trigger: "When the customs duty statement is received.",
  },
  {
    approval:
      "Each service is booked by the fleet manager, and any vehicle out of service is cleared by them.",
    category: "freight",
    escalation:
      "A vehicle with a safety defect is taken out of service and the fleet manager is called at once.",
    id: "freight-fleet-maintenance",
    kpi: "Services done on time, and vehicles out of service for maintenance.",
    steps: [
      "List vehicles due a service in the next 14 days.",
      "Book each service at the workshop and confirm the slot.",
      "Tell the dispatcher which vehicle is off the road and when it returns.",
      "Record the service and the next due date.",
    ],
    summary:
      "Book vehicle services ahead of time, and tell dispatch which vehicle is off the road and when it returns.",
    title: "Fleet maintenance",
    toolkits: [CAL, GMAIL, SLACK],
    trigger: "Weekly, for services due within 14 days.",
  },
  {
    approval:
      "Each certificate is sent after the broker confirms the policy covers the shipment.",
    category: "freight",
    escalation:
      "A customer asking for cover above the policy limit is referred to the insurance broker before a certificate is issued.",
    id: "freight-proof-of-insurance-requests",
    kpi: "Certificates issued within one working day of request.",
    steps: [
      "Read the request and identify the shipment and the cover needed.",
      "Attach the current certificate of insurance.",
      "Email the certificate to the customer and log the request.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Send each customer their certificate of insurance on request, once the cover for that shipment is confirmed.",
    title: "Proof of insurance requests",
    toolkits: [GMAIL, DRIVE],
    trigger: "When a customer asks for a certificate of insurance.",
  },
  {
    approval:
      "Each delay notice is shared with affected customers by the operations lead.",
    category: "freight",
    escalation:
      "A delay affecting more than five shipments is handled as an incident, with a named owner.",
    id: "freight-port-delay-notices",
    kpi: "Customers informed of a port delay within two hours of the notice.",
    steps: [
      "Read the port delay notice from the carrier.",
      "Post it to the operations channel with the vessel and the affected shipments.",
      "Flag every shipment that will miss its date.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Share each port delay with the operations team within two hours, with every affected shipment flagged.",
    title: "Port delay notices",
    toolkits: [GMAIL, SLACK],
    trigger: "When a port delay notice is received.",
  },
  {
    approval:
      "Each claim is approved by the finance lead before it is paid to the driver.",
    category: "freight",
    escalation:
      "A claim with no receipt, or over the policy limit, is returned to the driver.",
    id: "freight-driver-expense-claims",
    kpi: "Driver claims paid within five working days.",
    steps: [
      "Read each fuel or toll claim and its receipt.",
      "Check the claim against the trip record and the policy.",
      "Send approved claims to finance for payment.",
      "Notify the driver of the outcome.",
    ],
    summary:
      "Check each driver's fuel and toll claim against the trip and the policy, and send the approved ones to finance.",
    title: "Driver expense claims",
    toolkits: [BREX, SLACK, QUICKBOOKS],
    trigger: "When a driver submits a claim.",
  },
  {
    approval:
      "Each rate change is approved by the commercial manager before it is sent to the customer.",
    category: "freight",
    escalation:
      "A customer whose margin is below the floor is reviewed by the commercial manager before any change.",
    id: "freight-customer-rate-reviews",
    kpi: "Lanes with positive margin after the quarterly review.",
    steps: [
      "Pull the cost per lane for the quarter.",
      "Compare each customer's rate with the cost and the margin floor.",
      "Send the commercial manager the proposed changes.",
      "On approval, email the customer their new rate with the notice period.",
    ],
    summary:
      "Review each customer's rates against cost each quarter, and give notice of any change once it is approved.",
    title: "Customer rate reviews",
    toolkits: [SHEETS, GMAIL],
    trigger: "Quarterly, for each active customer.",
  },
  {
    approval:
      "Each milestone update is sent by the account owner for key customers.",
    category: "freight",
    escalation:
      "A consignment with no tracking event for two days is raised to the operations lead.",
    id: "freight-consignment-tracking",
    kpi: "Consignments delivered on the promised date.",
    steps: [
      "Log each consignment against its booking.",
      "Update each consignment's stage from the carrier's tracking.",
      "Mark each consignment delivered and create the invoice.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Track every consignment from booking to delivery, and invoice it as soon as it is delivered.",
    title: "Consignment tracking",
    toolkits: [SHEETS, GMAIL, QUICKBOOKS],
    trigger: "As each tracking event is received.",
  },
  {
    approval:
      "Each claim is opened and sent to the carrier by the claims handler, with the evidence checked first.",
    category: "freight",
    escalation:
      "A claim above the carrier's liability limit is escalated to the claims handler and the insurer.",
    id: "freight-cargo-claims",
    kpi: "Claims settled within the carrier's deadline.",
    steps: [
      "Create the claim record with the shipment, the damage and the value.",
      "Collect the photos, the proof of delivery and the packing list.",
      "Send the claim to the carrier with the evidence.",
      "Chase the carrier on the deadline and log the settlement.",
    ],
    summary:
      "Open each cargo damage claim with its evidence, send it to the carrier, and track it to settlement.",
    title: "Cargo claims",
    toolkits: [DRIVE, GMAIL, SLACK],
    trigger: "When damage is reported on a delivered shipment.",
  },
  {
    approval:
      "Each discrepancy is raised by the warehouse lead, and no goods are rejected without their approval.",
    category: "freight",
    escalation:
      "A delivery with a shortage or damage is held and the buyer is told the same day.",
    id: "freight-warehouse-receiving",
    kpi: "Deliveries received against purchase orders with zero unexplained variance.",
    steps: [
      "Read the delivery note on arrival.",
      "Match each line to its purchase order by item and quantity.",
      "Post any shortage or damage to the buyer's channel.",
      "Record the goods received against the purchase order.",
    ],
    summary:
      "Check each delivery against its purchase order on arrival, and raise any shortage or damage the same day.",
    title: "Warehouse receiving",
    toolkits: [SHEETS, SLACK],
    trigger: "When a delivery arrives at the warehouse.",
  },
];
