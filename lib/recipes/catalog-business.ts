// Business-grade versions of recipes. Each one replaces the recipe with the same id from the industry
// catalogue (the catalogue keeps the last version of an id). Each recipe sets out what starts it, the
// steps in order, what needs a person's approval before it goes out, the number to watch, and what
// happens when something goes wrong. Apps are exact Composio toolkit names.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });
const GMAIL = app("Gmail", "gmail");
const CAL = app("Google Calendar", "googlecalendar");
const SHEETS = app("Google Sheets", "googlesheets");
const DOCS = app("Google Docs", "googledocs");
const DRIVE = app("Google Drive", "googledrive");
const HUBSPOT = app("HubSpot", "hubspot");
const CALENDLY = app("Calendly", "calendly");
const TWILIO = app("Twilio", "twilio");
const DOCUSIGN = app("DocuSign", "docusign");
const SLACK = app("Slack", "slack");
const QUICKBOOKS = app("QuickBooks", "quickbooks");
const MAILCHIMP = app("Mailchimp", "mailchimp");
const NOTION = app("Notion", "notion");
const GBP = app("Google Business Profile", "googlebusinessprofile");

export const BUSINESS_CATEGORIES: RecipeCategory[] = [
  { id: "real-estate", label: "Real estate agents" },
];

export const BUSINESS_RECIPES: Recipe[] = [
  {
    approval:
      "Every buyer and seller email, and any change to a listing's price or status, is shown to the listing agent before it goes out.",
    category: "real-estate",
    escalation:
      "If the listing's photos or price are missing, stop, post the gap to the agent's channel, and do not publish.",
    id: "real-estate-new-listing-announcement",
    kpi: "Days from listing signed to first buyer enquiry, and open-house attendance.",
    steps: [
      "Read the listing sheet row: address, price, bedrooms, key features, open-house time.",
      "Confirm the photos and floor plan are in the listing folder and the price matches the signed agreement.",
      "Draft the announcement using the agency template, with the three strongest features first.",
      "Send the draft to the listing agent for approval.",
      "On approval, email it to the buyer segment that matches the price band and area.",
      "Create the open-house calendar entry and add the attendee sign-in link.",
      "Log the send and the list size in the listing sheet.",
    ],
    summary:
      "Announce each new listing to matching buyers, with approved copy, photos and an open-house slot.",
    title: "New listing announcement",
    toolkits: [GMAIL, CAL, SHEETS, HUBSPOT],
    trigger:
      "A listing row is marked 'signed' in the listing sheet. Checked every hour on weekdays.",
  },
  {
    approval:
      "Any offer to book a viewing with a buyer is confirmed by the agent before the calendar invite goes out.",
    category: "real-estate",
    escalation:
      "A lead with no budget or area recorded goes to the agent's qualification queue rather than being scored.",
    id: "real-estate-buyer-lead-qualification",
    kpi: "Share of new enquiries qualified within one hour, and viewings booked per qualified lead.",
    steps: [
      "Read the new enquiry from the website form and create the contact in HubSpot.",
      "Score the lead on budget, timing, and whether the area is one we list in.",
      "For scores above the threshold, propose three viewing slots from the agent's calendar.",
      "Send the agent the proposed slots for confirmation.",
      "On confirmation, send the buyer the invite and the listing pack.",
      "For lower scores, send a nurture email with two suggested listings.",
      "Record the score and the outcome on the HubSpot deal.",
    ],
    summary:
      "Score every buyer enquiry on budget, timing and fit, then book viewings for the qualified ones.",
    title: "Buyer lead qualification",
    toolkits: [HUBSPOT, CALENDLY, GMAIL, CAL],
    trigger:
      "A new enquiry arrives from the website or an email to the enquiries address. Runs as each arrives.",
  },
  {
    approval:
      "Reminders are sent automatically. Any change to a viewing time needs the agent's approval.",
    category: "real-estate",
    escalation:
      "If a buyer does not confirm by the evening before, the agent is told so they can phone.",
    id: "real-estate-viewing-reminders",
    kpi: "Viewing attendance rate, and no-shows per week.",
    steps: [
      "Find every viewing scheduled for tomorrow in the agents' calendars.",
      "Send each buyer an SMS with the address, the time, and the agent's direct number.",
      "Email the same details with the parking and access notes.",
      "Ask the buyer to reply C to confirm or R to reschedule.",
      "Record each reply against the viewing.",
      "Tell the agent about any viewing not confirmed by 6pm.",
    ],
    summary:
      "Remind buyers the day before a viewing, ask them to confirm, and flag anything unconfirmed to the agent.",
    title: "Viewing reminders",
    toolkits: [CAL, TWILIO, GMAIL],
    trigger: "Daily at 4pm for viewings the next day.",
  },
  {
    approval:
      "The agent approves every commission figure before the statement is sent. Payments are made by the accounts team.",
    category: "real-estate",
    escalation:
      "If a completed sale has no commission rate on file, the statement is held and the agent is asked to supply it.",
    id: "real-estate-commission-statements",
    kpi: "Days from month end to statements sent, and commission disputes per month.",
    steps: [
      "On the first working day, pull every completed sale from the month from QuickBooks.",
      "Match each sale to its agent and the agreed commission rate.",
      "Build one statement per agent: sales, gross commission, split, and net.",
      "Send each statement to the agent for approval.",
      "On approval, email the statement and raise the payment in QuickBooks.",
      "Post a summary of total commission paid to the finance channel.",
    ],
    summary:
      "Build each agent's monthly commission statement from completed sales, with approval before anything is sent.",
    title: "Commission statements",
    toolkits: [QUICKBOOKS, SHEETS, GMAIL, SLACK],
    trigger: "First working day of each month at 9am.",
  },
  {
    approval:
      "Each update is reviewed by the listing agent before it is sent to the seller.",
    category: "real-estate",
    escalation:
      "A seller with a feedback request older than five days is flagged to the agent to phone.",
    id: "real-estate-seller-update",
    kpi: "Seller satisfaction in the quarterly review, and feedback replies received.",
    steps: [
      "Collect, for each listing, the week's viewings, enquiries, and buyer feedback.",
      "Summarise the week in three points: interest, price response, and next action.",
      "Send the draft to the listing agent for review.",
      "On approval, email the seller the update with the feedback attached.",
      "Book the next review call in the agent's calendar.",
    ],
    summary:
      "Send every seller a weekly update on viewings, enquiries and buyer feedback, approved by the agent first.",
    title: "Seller weekly update",
    toolkits: [GMAIL, HUBSPOT, CAL],
    trigger: "Every Friday at 3pm for each active listing.",
  },
  {
    approval:
      "The market report is reviewed by a senior agent before it goes to clients.",
    category: "real-estate",
    escalation:
      "If fewer than five sales exist in an area, the area is left out and the gap is noted.",
    id: "real-estate-market-report",
    kpi: "Clients who open the report, and listing appointments that cite it.",
    steps: [
      "Pull the last month's completed sales by postcode from the sales sheet.",
      "Calculate median price, days on market, and price change against the previous month.",
      "Write the summary in the report template, one page per area.",
      "Send the draft to the senior agent for review.",
      "On approval, send the report to the client list for each area.",
    ],
    summary:
      "Produce a monthly area report with median prices and days on market, reviewed before it is sent to clients.",
    title: "Monthly market report",
    toolkits: [SHEETS, DOCS, GMAIL],
    trigger: "First working day of each month.",
  },
  {
    approval:
      "The open-house follow-up email is approved by the agent before it is sent.",
    category: "real-estate",
    escalation:
      "A visitor who gave a phone number and asked to be called is passed to the agent the same day.",
    id: "real-estate-open-house-followup",
    kpi: "Open-house visitors who book a second viewing or request a valuation.",
    steps: [
      "Pull the sign-in list for the open house from the form.",
      "Add each visitor to HubSpot with the listing as their interest.",
      "Draft a follow-up that names the property and offers a second viewing.",
      "Send the draft to the agent for approval.",
      "On approval, send the follow-up within 24 hours of the open house.",
    ],
    summary:
      "Follow up every open-house visitor within a day, with approved copy and a second-viewing offer.",
    title: "Open-house follow-up",
    toolkits: [HUBSPOT, GMAIL, SHEETS],
    trigger: "The morning after each open house.",
  },
  {
    approval:
      "Each proposed valuation meeting is confirmed by the agent before the seller is contacted.",
    category: "real-estate",
    escalation:
      "A referral with no contact details is returned to the referrer for completion.",
    id: "real-estate-referral-thank-you",
    kpi: "Referrals received per month, and repeat referrals from the same source.",
    steps: [
      "Find every deal closed in the last 30 days that came from a referral.",
      "Send the referrer a personal thank-you, signed by the agent.",
      "Offer a coffee or a valuation review as the next step.",
      "Book the agreed catch-up in the agent's calendar.",
      "Log the referral source and the thank-you on the contact record.",
    ],
    summary:
      "Thank every referrer within a month of a referred deal closing, and book a catch-up.",
    title: "Referral thank-you",
    toolkits: [HUBSPOT, GMAIL, CAL],
    trigger: "Monthly, for deals closed in the previous 30 days.",
  },
  {
    approval:
      "The rent review letter is approved by the property manager before it goes to the tenant.",
    category: "real-estate",
    escalation:
      "A tenancy with no end date on record is listed for the manager to check.",
    id: "real-estate-lease-renewal",
    kpi: "Renewals secured before the lease ends, and void periods avoided.",
    steps: [
      "Read every tenancy ending in the next 90 days from the lease register.",
      "At 90 days, send the landlord the renewal options and the current market rent.",
      "At 60 days, send the tenant the renewal offer for the manager's approval.",
      "At 30 days, follow up any tenant who has not replied.",
      "Record each outcome in the register.",
    ],
    summary:
      "Track every tenancy ending in 90 days and run the renewal offer through the three reminder points.",
    title: "Lease renewal tracking",
    toolkits: [SHEETS, GMAIL, CAL],
    trigger: "Daily check of the lease register.",
  },
  {
    approval:
      "The listing photo post is approved by the agent before it is published.",
    category: "real-estate",
    escalation:
      "A listing with fewer than eight photos is not posted until the photographer adds more.",
    id: "real-estate-listing-social-post",
    kpi: "Enquiries from social posts per listing.",
    steps: [
      "Check the listing folder has the approved photos and the agreed price.",
      "Write a caption with the price, the bedrooms, and one local feature.",
      "Send the post to the agent for approval.",
      "On approval, post to Instagram and Facebook on the agency page.",
      "Record the post link on the listing row.",
    ],
    summary:
      "Post each new listing to social media with approved photos, price and a local feature.",
    title: "Listing social post",
    toolkits: [DRIVE, SLACK, GMAIL],
    trigger: "When a listing is announced.",
  },
  {
    approval:
      "Every offer to a client on documents is checked by the agent before it is sent for signature.",
    category: "real-estate",
    escalation:
      "A client who has not sent identity documents after 7 days is escalated to the agent.",
    id: "real-estate-client-documents",
    kpi: "Days to complete a client's document pack.",
    steps: [
      "List each client's outstanding documents: ID, proof of funds, and signed forms.",
      "Email the client the list with the reason each item is needed.",
      "Send any contract that needs signature through DocuSign.",
      "File each signed document in the client's folder.",
      "Update the client record with the completion status.",
    ],
    summary:
      "Collect the documents each buyer or seller needs, send contracts for signature, and file the signed copies.",
    title: "Client document collection",
    toolkits: [DRIVE, DOCUSIGN, GMAIL, HUBSPOT],
    trigger: "When a client moves to offer or instruction stage.",
  },
  {
    approval:
      "Price-drop emails to buyers are reviewed by the agent before they are sent.",
    category: "real-estate",
    escalation:
      "A listing whose price changed twice in a month is flagged to the agent rather than emailed.",
    id: "real-estate-price-drop-alerts",
    kpi: "Viewings booked from price-drop alerts.",
    steps: [
      "Find listings whose price fell since the last check.",
      "Match each to buyers whose saved search covers the area and budget.",
      "Draft the alert with the old and new price.",
      "Send the draft to the agent for approval.",
      "On approval, send the alert and log it against each buyer.",
    ],
    summary:
      "Alert buyers whose saved search matches a listing after its price falls, with approval first.",
    title: "Price-drop alerts",
    toolkits: [HUBSPOT, MAILCHIMP, GMAIL],
    trigger: "Daily, after the listing feed updates.",
  },
  {
    approval:
      "The chase is sent by the agent's assistant, from their name, after their review.",
    category: "real-estate",
    escalation:
      "A buyer still without a pre-approval after 14 days is moved to the agent's follow-up list.",
    id: "real-estate-mortgage-chase",
    kpi: "Buyers with a pre-approval within 14 days of registering interest.",
    steps: [
      "List buyers who registered interest but have no mortgage pre-approval on file.",
      "Send each a reminder with the lender's form and a short explanation.",
      "After three days without a reply, offer a call with the agent's assistant.",
      "Record each response and the agreed next step.",
    ],
    summary:
      "Chase buyers who have not yet given their mortgage pre-approval, with a clear next step each time.",
    title: "Mortgage pre-approval chase",
    toolkits: [GMAIL, HUBSPOT, CALENDLY],
    trigger: "Every Monday for buyers without a pre-approval.",
  },
  {
    approval:
      "Each agent's onboarding plan is approved by the branch manager before the first week starts.",
    category: "real-estate",
    escalation:
      "A missing system login is raised to the IT owner on the same day.",
    id: "real-estate-agent-onboarding",
    kpi: "Days from start date to first listing appointment.",
    steps: [
      "Create the new agent's workspace page from the onboarding template.",
      "Request logins for CRM, email and the listing portal.",
      "Send the first-week schedule to the agent and the branch manager.",
      "Post the welcome message in the team channel with their introduction.",
      "Book their check-in meetings for days two, five and ten.",
    ],
    summary:
      "Onboard a new agent with their workspace, system access, first-week schedule and check-in meetings.",
    title: "Agent onboarding",
    toolkits: [NOTION, SLACK, GMAIL, CAL],
    trigger: "When an agent's start date is entered in the HR register.",
  },
  {
    approval:
      "Feedback requests go out automatically. Any change to the listing's price is the agent's decision.",
    category: "real-estate",
    escalation:
      "Feedback that mentions a legal or safety concern goes straight to the agent.",
    id: "real-estate-viewing-feedback",
    kpi: "Feedback responses per viewing, and offers that follow a viewing.",
    steps: [
      "Find viewings held in the last 24 hours.",
      "Send each attendee a three-question feedback form.",
      "Log each answer against the listing.",
      "Summarise the day's feedback for the agent in three points.",
    ],
    summary:
      "Ask every viewing attendee for feedback within a day, and give the agent a summary of what buyers said.",
    title: "Viewing feedback",
    toolkits: [CAL, GMAIL, HUBSPOT, SHEETS],
    trigger: "Each morning for the previous day's viewings.",
  },
  {
    approval:
      "Each competitor summary is read by the agent. Nothing is sent to clients from it.",
    category: "real-estate",
    escalation:
      "A competitor listing with a price below our own valuation is flagged the same day.",
    id: "real-estate-competitor-watch",
    kpi: "Listing-to-offer time compared with the local average.",
    steps: [
      "Read new listings in our areas from the listing feed.",
      "Add each to the comparison sheet with price, size and days listed.",
      "Flag any competitor listing priced below our valuation.",
      "Email the agent a summary with the flagged listings first.",
    ],
    summary:
      "Watch the local market every morning and tell the agent about new competitor listings that matter.",
    title: "Competitor listing watch",
    toolkits: [SHEETS, GMAIL],
    trigger: "Every weekday at 8am.",
  },
  {
    approval:
      "The closing checklist is confirmed by the agent before the completion date is confirmed to the client.",
    category: "real-estate",
    escalation:
      "A missing signature or deposit within 48 hours of completion is escalated to the agent and the solicitor.",
    id: "real-estate-closing-checklist",
    kpi: "Completions on the agreed date, and chasers needed per completion.",
    steps: [
      "Open the closing checklist for the deal from the template.",
      "Confirm the contracts, the deposit, and the solicitor's details are on file.",
      "Post the checklist to the deal channel for each party to tick off.",
      "Confirm the signatures and the handover of keys.",
      "Mark the deal complete and archive the file.",
    ],
    summary:
      "Run the closing checklist for each sale so contracts, deposits and keys are all in place before completion.",
    title: "Closing checklist",
    toolkits: [CAL, SLACK, DOCUSIGN],
    trigger: "Seven days before each agreed completion date.",
  },
  {
    approval:
      "Review requests are sent after the agent confirms the sale completed without a dispute.",
    category: "real-estate",
    escalation:
      "A client who reports a problem is taken out of the review request and handed to the agent.",
    id: "real-estate-review-requests",
    kpi: "Public reviews received per completed sale.",
    steps: [
      "Find sales completed seven days ago with no open dispute.",
      "Send each client a short review request with the review link.",
      "Log every request sent and any reply against the deal.",
      "Send a single reminder to clients who have not replied after five days.",
    ],
    summary:
      "Ask each client for a public review a week after completion, and keep the complaints away from the public link.",
    title: "Review requests after sale",
    toolkits: [GBP, GMAIL, HUBSPOT],
    trigger: "Daily, for sales completed seven days earlier.",
  },
  {
    approval:
      "The team board is reviewed by the branch manager before it is posted to the wider team.",
    category: "real-estate",
    escalation:
      "Any agent with zero viewings for two weeks is flagged to the branch manager.",
    id: "real-estate-team-board",
    kpi: "Listings, viewings and offers per agent, week on week.",
    steps: [
      "Count listings taken, viewings held and offers received for each agent this week.",
      "Compare each figure with the previous week and the target.",
      "Update the team board sheet.",
      "Post the summary to the branch channel after the manager's review.",
    ],
    summary:
      "Give the branch a weekly board of listings, viewings and offers per agent, against target.",
    title: "Team performance board",
    toolkits: [SHEETS, SLACK],
    trigger: "Every Monday at 9am.",
  },
  {
    approval:
      "Each tenant email is approved by the property manager before it goes out.",
    category: "real-estate",
    escalation:
      "A vacant unit with no enquiry in 30 days gets a pricing review request to the agent.",
    id: "real-estate-vacancy-watch",
    kpi: "Days a unit stays vacant.",
    steps: [
      "Read every unit marked vacant in the register.",
      "Confirm each is listed on the portals with current availability.",
      "Log each enquiry against the unit with its source.",
      "Send the agent a weekly list of units with no enquiry in the last 14 days.",
    ],
    summary:
      "Keep every vacant unit listed, current and tracked until it is let.",
    title: "Vacancy watch",
    toolkits: [SHEETS, GMAIL],
    trigger: "Daily, for units marked vacant.",
  },
];
