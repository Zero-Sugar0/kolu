// Business-grade versions of property-management and marketing-agency recipes. Each keeps the id of the
// first-draft recipe it replaces, so it takes that recipe's place in the catalogue.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });
const GMAIL = app("Gmail", "gmail");
const CAL = app("Google Calendar", "googlecalendar");
const SHEETS = app("Google Sheets", "googlesheets");
const DOCS = app("Google Docs", "googledocs");
const DRIVE = app("Google Drive", "googledrive");
const DOCUSIGN = app("DocuSign", "docusign");
const SLACK = app("Slack", "slack");
const QUICKBOOKS = app("QuickBooks", "quickbooks");
const STRIPE = app("Stripe", "stripe");
const TRELLO = app("Trello", "trello");
const TWILIO = app("Twilio", "twilio");
const NOTION = app("Notion", "notion");
const TYPEFORM = app("Typeform", "typeform");
const CALENDLY = app("Calendly", "calendly");
const HUBSPOT = app("HubSpot", "hubspot");
const BUFFER = app("Buffer", "buffer");
const INSTAGRAM = app("Instagram", "instagram");
const LINKEDIN = app("LinkedIn", "linkedin");
const ASANA = app("Asana", "asana");
const PANDADOC = app("PandaDoc", "pandadoc");
const GA = app("Google Analytics", "googleanalytics");
const HARVEST = app("Harvest", "harvest");
const MAILCHIMP = app("Mailchimp", "mailchimp");

export const BUSINESS3_CATEGORIES: RecipeCategory[] = [
  { id: "property-management", label: "Property management" },
  { id: "agencies", label: "Marketing agencies" },
];

export const BUSINESS3_RECIPES: Recipe[] = [
  {
    approval:
      "Each reminder goes out automatically; any payment plan or fee waiver needs the property manager's approval.",
    category: "property-management",
    escalation:
      "A tenant three weeks behind is passed to the property manager for a call and a payment plan.",
    id: "property-management-rent-collection-reminders",
    kpi: "Rent collected on the due date, and arrears at month end.",
    steps: [
      "List tenants with rent due in three days and no payment received.",
      "Send each a reminder with the amount, the due date and the payment link.",
      "Log any tenant who replies with a payment date.",
      "Flag anyone still unpaid on the due date to the property manager.",
    ],
    summary:
      "Remind every tenant three days before rent is due, with a payment link, and flag late payments the same day.",
    title: "Rent collection reminders",
    toolkits: [QUICKBOOKS, GMAIL, STRIPE],
    trigger: "Daily, for rent due in three days.",
  },
  {
    approval:
      "Each job is confirmed to the tenant once the property manager has approved the contractor's visit.",
    category: "property-management",
    escalation:
      "An emergency fault such as a leak, no heat or a gas smell goes straight to the on-call engineer by phone, not the board.",
    id: "property-management-maintenance-request-intake",
    kpi: "Hours from request to first contractor contact, by priority.",
    steps: [
      "Read the new maintenance request form and confirm the unit and the issue.",
      "Set the priority: emergency, urgent or routine.",
      "Create a job card on the board with photos, the unit and the tenant's availability.",
      "Post the card to the maintenance channel for assignment.",
      "Confirm the request to the tenant with the expected response time.",
    ],
    summary:
      "Turn each tenant maintenance request into a prioritised job card, assigned and confirmed to the tenant the same day.",
    title: "Maintenance request intake",
    toolkits: [TYPEFORM, TRELLO, SLACK],
    trigger: "As each maintenance request form is submitted.",
  },
  {
    approval:
      "Each work order is approved by the property manager when its cost is over the approval limit.",
    category: "property-management",
    escalation:
      "A contractor who does not confirm within four hours is replaced by the next on the approved list.",
    id: "property-management-vendor-job-dispatch",
    kpi: "Jobs confirmed by the contractor within four hours of dispatch.",
    steps: [
      "Read each approved job from the board, with the unit and the fault.",
      "Email the contractor the job details, the access arrangements and the photos.",
      "Book the visit in the calendar once the contractor confirms the time.",
      "Send the tenant the visit time and the contractor's name.",
    ],
    summary:
      "Send each approved job to the right contractor with access details and book the visit with the tenant informed.",
    title: "Vendor job dispatch",
    toolkits: [GMAIL, CAL, TRELLO],
    trigger: "When a job card moves to approved.",
  },
  {
    approval:
      "The inventory and lease are checked by the property manager before the tenant signs.",
    category: "property-management",
    escalation:
      "A missing signed lease or deposit receipt by the move-in date is raised to the property manager that day.",
    id: "property-management-move-in-checklist",
    kpi: "Move-ins completed with a signed lease and inventory on day one.",
    steps: [
      "Create the inventory from the unit's template, with the condition of each room.",
      "Send the lease to the tenant for signature through DocuSign.",
      "Confirm the deposit has been received before the keys are released.",
      "Email the tenant the move-in pack and the key handover time.",
      "File the signed lease and the signed inventory in the unit's folder.",
    ],
    summary:
      "Prepare each move-in with a signed lease, a recorded inventory and a confirmed deposit before keys change hands.",
    title: "Move-in checklist",
    toolkits: [DOCUSIGN, GMAIL, DOCS, DRIVE],
    trigger: "Five days before a tenancy start date.",
  },
  {
    approval:
      "The deposit deduction is approved by the property manager and explained to the tenant in writing before it is made.",
    category: "property-management",
    escalation:
      "A tenant who disputes a deduction is referred to the property manager, and the deposit is held.",
    id: "property-management-move-out-inspection-report",
    kpi: "Deposits returned within the legal deadline, and disputes per move-out.",
    steps: [
      "Compile the inspection notes and photos against the move-in inventory.",
      "Write the report from the template, comparing each room with its condition at move-in.",
      "Calculate any deduction, itemised with receipts.",
      "Send the report and the deposit calculation to the tenant.",
      "File the report and the photos in the unit's folder.",
    ],
    summary:
      "Compile each move-out report against the move-in inventory, with an itemised deposit calculation sent to the tenant.",
    title: "Move-out inspection report",
    toolkits: [DOCS, DRIVE, GMAIL, QUICKBOOKS],
    trigger: "Within three days of a tenant returning the keys.",
  },
  {
    approval:
      "Each renewal offer is approved by the property manager before the tenant receives it.",
    category: "property-management",
    escalation:
      "A tenancy ending in 30 days with no decision goes to the property manager for a call.",
    id: "property-management-lease-expiry-tracker",
    kpi: "Renewals secured before expiry, and void days avoided.",
    steps: [
      "Read every tenancy ending within 60 days from the register.",
      "Email the manager the list with the current market rent for each unit.",
      "On the manager's approval, send each tenant the renewal offer.",
      "Book a renewal review in the calendar for any tenant who has not replied in ten days.",
    ],
    summary:
      "Track every tenancy ending in 60 days, with the market rent and a renewal offer approved before it goes out.",
    title: "Lease expiry tracker",
    toolkits: [SHEETS, GMAIL, CAL],
    trigger: "Daily, for tenancies ending within 60 days.",
  },
  {
    approval:
      "The owner's statement is checked by the property manager before it is emailed.",
    category: "property-management",
    escalation:
      "An owner statement with an unreconciled amount is held until the difference is explained.",
    id: "property-management-owner-monthly-statement",
    kpi: "Owner statements sent by the fifth working day, with zero queries.",
    steps: [
      "Pull each property's income and costs for the month from QuickBooks.",
      "Build each owner's statement: rent collected, costs, fees and net payout.",
      "Send the statement to the property manager for checking.",
      "On approval, email the statement and save a copy to the owner's folder.",
    ],
    summary:
      "Send each owner a monthly statement of rent collected, costs, fees and net payout, checked before it goes out.",
    title: "Owner monthly statement",
    toolkits: [QUICKBOOKS, GMAIL, DRIVE],
    trigger: "On the fifth working day of each month.",
  },
  {
    approval:
      "Each decision on an applicant is made by the property manager; the automated message only reports the status.",
    category: "property-management",
    escalation:
      "An applicant whose checks are overdue by five days is told the expected date and flagged to the manager.",
    id: "property-management-tenant-screening-status",
    kpi: "Applicants told their status within one working day of each change.",
    steps: [
      "Read each applicant's screening status change.",
      "Send the applicant a plain-language status update and the next step.",
      "Notify the leasing team of any applicant who needs a decision.",
      "Record each status change against the applicant's file.",
    ],
    summary:
      "Keep every applicant informed of their screening status, and put decisions in front of the leasing team.",
    title: "Tenant screening status",
    toolkits: [TYPEFORM, GMAIL, SLACK],
    trigger: "When a screening result changes.",
  },
  {
    approval:
      "Inspection dates are confirmed by the property manager before tenants are asked to book.",
    category: "property-management",
    escalation:
      "A tenant who does not book an inspection within two weeks is sent a formal notice by the manager.",
    id: "property-management-inspection-scheduling",
    kpi: "Annual safety inspections completed on time, per property.",
    steps: [
      "List properties with a safety inspection due in the next 60 days.",
      "Offer each tenant booking slots from the engineer's calendar.",
      "Confirm each booking and send the tenant the access instructions.",
      "Record the completed inspection and the certificate date.",
    ],
    summary:
      "Book every annual safety inspection with the tenant before it falls due, and record each certificate.",
    title: "Inspection scheduling",
    toolkits: [CAL, CALENDLY, GMAIL],
    trigger: "Weekly, for inspections due within 60 days.",
  },
  {
    approval:
      "Each overspend alert goes to the property manager; no supplier is challenged automatically.",
    category: "property-management",
    escalation:
      "A bill more than 20% above the unit's average is queried with the supplier by the manager.",
    id: "property-management-utility-bill-tracker",
    kpi: "Utility spend per unit, against last year.",
    steps: [
      "Read each new utility bill from the mailbox.",
      "Log the bill against its property and unit in the tracker.",
      "Compare the amount with the same bill last month and last year.",
      "Post any jump over twenty percent to the owner's channel.",
    ],
    summary:
      "Log every utility bill against its unit and tell the manager about any jump before it becomes a surprise.",
    title: "Utility bill tracker",
    toolkits: [GMAIL, SHEETS, SLACK],
    trigger: "As each utility bill arrives.",
  },
  {
    approval:
      "The landlord report is reviewed by the property manager before it goes to the landlord.",
    category: "property-management",
    escalation:
      "A property with missing occupancy data is listed as incomplete rather than estimated.",
    id: "property-management-landlord-reporting-pack",
    kpi: "Quarterly packs sent by the tenth working day after quarter end.",
    steps: [
      "Pull occupancy, arrears and maintenance spend for each property this quarter.",
      "Fill the landlord pack template and add a short commentary per property.",
      "Send the pack to the property manager for review.",
      "On approval, email each landlord their pack.",
    ],
    summary:
      "Send each landlord a quarterly pack of occupancy, arrears and maintenance spend, reviewed first.",
    title: "Landlord reporting pack",
    toolkits: [DOCS, SHEETS, GMAIL],
    trigger: "On the tenth working day after each quarter end.",
  },
  {
    approval:
      "Each formal step in the sequence is approved by the property manager; the first two are automatic.",
    category: "property-management",
    escalation:
      "A tenant reaching thirty days in arrears is handed to the property manager and the sequence stops.",
    id: "property-management-arrears-follow-up-sequence",
    kpi: "Arrears recovered, and tenants who clear arrears within a payment plan.",
    steps: [
      "List tenants more than fourteen days in arrears.",
      "Send an email with the balance and the payment link.",
      "A week later, send an SMS with the same balance.",
      "Pass the tenant to the property manager at thirty days, and stop the automated steps.",
    ],
    summary:
      "Chase tenant arrears in a fixed sequence, with the balance and a payment link, and hand over to the manager at thirty days.",
    title: "Arrears follow-up sequence",
    toolkits: [GMAIL, TWILIO, QUICKBOOKS],
    trigger: "Daily, for tenants more than fourteen days in arrears.",
  },
  {
    approval:
      "The welcome pack is checked by the property manager before the first tenant is welcomed.",
    category: "property-management",
    escalation:
      "A new tenant who has not confirmed their emergency contact within three days is chased by phone.",
    id: "property-management-tenant-welcome-sequence",
    kpi: "Tenants who complete the welcome steps in their first week.",
    steps: [
      "Email the new tenant the welcome pack with the house rules.",
      "Ask them to confirm their emergency contact and bin day.",
      "Add the tenant to the building page with the emergency numbers.",
      "Post the new tenant to the building channel for the team.",
    ],
    summary:
      "Welcome each new tenant with the house rules, emergency contacts and building information in their first week.",
    title: "Tenant welcome sequence",
    toolkits: [GMAIL, NOTION, SLACK],
    trigger: "When a tenancy starts.",
  },
  {
    approval:
      "A contractor who has an expired certificate is not sent to any site until the certificate is renewed.",
    category: "property-management",
    escalation:
      "A contractor with an expired certificate is blocked from the approved list until the manager clears it.",
    id: "property-management-contractor-insurance-check",
    kpi: "Contractors with a current certificate on every job.",
    steps: [
      "Read each contractor's insurance certificate and expiry date.",
      "Request renewal from any contractor expiring within thirty days.",
      "Record the status in the vendor register.",
      "Block any contractor whose certificate has expired.",
    ],
    summary:
      "Check every contractor's insurance certificate before they are sent to a site, and block any that has expired.",
    title: "Contractor insurance check",
    toolkits: [DOCUSIGN, GMAIL, SHEETS],
    trigger: "Monthly, and before each contractor's first job.",
  },
  {
    approval:
      "Each listing change is checked against the current lease status before it is published.",
    category: "property-management",
    escalation:
      "A vacant unit with no enquiry in 30 days goes to the manager for a pricing review.",
    id: "property-management-vacancy-listing-sync",
    kpi: "Days a unit stays vacant, and enquiries per listing.",
    steps: [
      "Read every vacant unit from the register.",
      "Publish or update its listing on the rental portals with the current availability.",
      "Log every enquiry against the unit with its source.",
      "Send the manager a weekly list of units with no enquiry in fourteen days.",
    ],
    summary:
      "Keep every vacant unit listed on the portals with current availability, and track each enquiry to a viewing.",
    title: "Vacancy listing sync",
    toolkits: [GMAIL, SHEETS],
    trigger: "Daily, for units marked vacant.",
  },
  {
    approval:
      "Each deduction is approved by the property manager before the tenant is notified.",
    category: "property-management",
    escalation:
      "A deposit not returned or claimed within the legal period is escalated to the property manager at once.",
    id: "property-management-deposit-return-tracking",
    kpi: "Deposits returned or claimed within the legal deadline.",
    steps: [
      "List deposits due for return or claim this month.",
      "Email each tenant their return amount, or the deduction with its reason.",
      "Log each return in QuickBooks.",
      "Calendar any disputed deposit for the manager's review.",
    ],
    summary:
      "Track every deposit to its return or claim, and keep each one inside the legal deadline.",
    title: "Deposit return tracking",
    toolkits: [QUICKBOOKS, GMAIL, CAL],
    trigger: "Weekly, for deposits due within 30 days.",
  },
  {
    approval:
      "Every building notice is approved by the property manager before it is posted.",
    category: "property-management",
    escalation:
      "An urgent notice such as a water shut-off is posted by phone and by email at once, without waiting for approval.",
    id: "property-management-building-notice-board",
    kpi: "Notices delivered to every tenant within a day of approval.",
    steps: [
      "Draft the notice from the request, with the date, time and what to expect.",
      "Send it to the property manager for approval.",
      "On approval, email all tenants and post it in the building channel.",
      "Log the notice in the notices document.",
    ],
    summary:
      "Send building-wide notices such as works and shut-offs to every tenant, approved and logged.",
    title: "Building notice board",
    toolkits: [GMAIL, SLACK, DOCS],
    trigger: "When a building notice is requested.",
  },
  {
    approval:
      "Each renewal is reviewed by the owner before the premium is accepted.",
    category: "property-management",
    escalation:
      "A property with no insurance renewal date recorded is listed for the manager to check the same day.",
    id: "property-management-insurance-renewal-reminders",
    kpi: "Properties renewed before expiry, with no lapse in cover.",
    steps: [
      "Read every property's insurance renewal date from the register.",
      "Email the owner last year's premium and the renewal date at 60 days.",
      "Book a review call with the owner at 30 days.",
      "Record the renewal decision against the property.",
    ],
    summary:
      "Warn each owner sixty days before a property's insurance renews, with last year's premium and a review call.",
    title: "Insurance renewal reminders",
    toolkits: [SHEETS, GMAIL, CAL],
    trigger: "Daily, for renewals within 60 days.",
  },
  {
    approval:
      "Any repair above the owner's limit is approved by the owner before the contractor is instructed.",
    category: "property-management",
    escalation:
      "A quote with no breakdown is returned to the contractor for itemising before it is approved.",
    id: "property-management-repair-cost-approval",
    kpi: "Repairs approved within two working days of the quote.",
    steps: [
      "Read each contractor quote and check it has an itemised breakdown.",
      "Send any quote above the threshold to the owner for approval.",
      "Confirm the decision in writing to the contractor.",
      "Raise the purchase order in QuickBooks on approval.",
    ],
    summary:
      "Route each repair quote above the owner's limit for approval, and raise the order once it is agreed.",
    title: "Repair cost approval",
    toolkits: [DOCUSIGN, GMAIL, QUICKBOOKS],
    trigger: "When a contractor quote is received.",
  },
  {
    approval:
      "The rota is published by the operations lead; it is not changed by the automated reminders.",
    category: "property-management",
    escalation:
      "An out-of-hours call with no one on the rota is escalated to the operations lead at once.",
    id: "property-management-holiday-cover-rota",
    kpi: "Out-of-hours calls answered by a named person within 15 minutes.",
    steps: [
      "Build the on-call rota for the holiday period from team availability.",
      "Post the rota to the team channel and confirm each person's cover.",
      "Email tenants the out-of-hours number and when it applies.",
      "Confirm the rota with the operations lead at least two weeks before the period.",
    ],
    summary:
      "Publish a holiday on-call rota, confirm each person's cover, and tell tenants exactly who to call.",
    title: "Holiday cover rota",
    toolkits: [CAL, SLACK, GMAIL],
    trigger: "Four weeks before each holiday period.",
  },
  {
    approval:
      "Each post and each client report is approved by the account lead before it goes out.",
    category: "agencies",
    escalation:
      "A metric that falls more than 20% week on week is flagged to the account lead the same day.",
    id: "agencies-client-reporting",
    kpi: "Reports delivered by the second working day, and client renewals.",
    steps: [
      "Pull the month's metrics for each client from the analytics account.",
      "Fill the report template with the results against the agreed goals.",
      "Write a three-point summary of what changed and why.",
      "Send the report to the account lead for review.",
      "On approval, email the report to the client.",
    ],
    summary:
      "Give each client a monthly report of results against their agreed goals, with a clear summary, reviewed before it is sent.",
    title: "Client reporting",
    toolkits: [GA, SHEETS, DOCS, GMAIL],
    trigger: "On the second working day of each month.",
  },
  {
    approval:
      "Every calendar is approved by the client before any post is scheduled.",
    category: "agencies",
    escalation:
      "A client who has not approved a calendar five days before the first post is escalated to the account lead.",
    id: "agencies-content-calendar-approvals",
    kpi: "Calendars approved before the month starts.",
    steps: [
      "Build the content calendar from the agreed plan and the client's priorities.",
      "Send it to the client for approval with the reasons for each post.",
      "Record each change the client asks for.",
      "Lock the calendar on approval and share it with the team.",
    ],
    summary:
      "Send each client a content calendar with the reasons for each post, and lock it once they approve.",
    title: "Content calendar approvals",
    toolkits: [NOTION, SLACK, GMAIL],
    trigger: "Ten working days before each month starts.",
  },
  {
    approval:
      "Posts are scheduled only after the client has approved the copy and the images.",
    category: "agencies",
    escalation:
      "A post with no approved image is held and the account team is told the same day.",
    id: "agencies-social-post-scheduling",
    kpi: "Posts published on schedule, and engagement per post.",
    steps: [
      "Read the approved posts from the calendar.",
      "Schedule each post across the channels at its agreed time.",
      "Check each post shows correctly in the preview.",
      "Confirm the queue to the client each Monday.",
    ],
    summary:
      "Schedule each approved post across the right channels at its agreed time, and confirm the queue to the client.",
    title: "Social post scheduling",
    toolkits: [BUFFER, INSTAGRAM, LINKEDIN],
    trigger: "When a post is approved in the calendar.",
  },
  {
    approval:
      "The launch checklist is signed off by the account lead before the campaign goes live.",
    category: "agencies",
    escalation:
      "A launch task overdue by two days is escalated to the account lead and the campaign date is reviewed.",
    id: "agencies-campaign-launch-checklist",
    kpi: "Campaigns launched on the agreed date, with every task complete.",
    steps: [
      "Create the launch task list from the campaign template.",
      "Assign an owner and a due date to each task.",
      "Post the launch status to the team channel each morning.",
      "Mark the launch ready only when every task is complete and approved.",
    ],
    summary:
      "Run each campaign launch from one checklist, with an owner and a due date on every task, signed off before go-live.",
    title: "Campaign launch checklist",
    toolkits: [ASANA, SLACK, GMAIL],
    trigger: "Ten working days before a campaign's launch date.",
  },
  {
    approval:
      "The handover is confirmed by the marketing lead before the sales team is contacted.",
    category: "agencies",
    escalation:
      "A lead that does not meet the score is kept in marketing and nurtured, not passed to sales.",
    id: "agencies-lead-handover",
    kpi: "Qualified leads contacted by sales within one working day.",
    steps: [
      "Find leads that reached the qualification score this week.",
      "Create the sales task in HubSpot with the source and the engagement history.",
      "Send the sales owner the context in a short email.",
      "Record the handover date on the lead.",
    ],
    summary:
      "Pass each qualified lead to sales with its full history, so the first call starts from what the prospect has already done.",
    title: "Lead handover",
    toolkits: [HUBSPOT, GMAIL, SLACK],
    trigger: "When a lead reaches the qualification score.",
  },
  {
    approval:
      "Each invoice is checked against the retainer schedule before it is sent.",
    category: "agencies",
    escalation:
      "A client with a retainer change this month is invoiced by hand, not by the automatic run.",
    id: "agencies-retainer-invoicing",
    kpi: "Retainers invoiced on the first working day, with zero billing queries.",
    steps: [
      "Pull each active retainer and its amount from QuickBooks.",
      "Create the invoice with the agreed terms and any approved extras.",
      "Email the invoice to the client with the payment terms.",
      "Log each invoice against the account and the month.",
    ],
    summary:
      "Invoice each active retainer on the first working day, with the agreed terms and any approved extras.",
    title: "Retainer invoicing",
    toolkits: [QUICKBOOKS, GMAIL],
    trigger: "On the first working day of each month.",
  },
  {
    approval:
      "The brief is approved by the account lead before it goes to the creative team.",
    category: "agencies",
    escalation:
      "A request with no goal or deadline is returned to the client before any brief is written.",
    id: "agencies-creative-briefs",
    kpi: "Creative briefs approved first time, with no rewrites.",
    steps: [
      "Read the client's request and check it has a goal, an audience and a deadline.",
      "Write the brief from the template.",
      "Send the brief to the account lead for approval.",
      "Assign the approved brief to the team in Asana.",
    ],
    summary:
      "Turn each client request into an approved brief with a goal, an audience and a deadline, before creative starts.",
    title: "Creative briefs",
    toolkits: [DOCS, ASANA, SLACK],
    trigger: "When a client request is logged.",
  },
  {
    approval: "Changes to any budget or bid are made only by the account lead.",
    category: "agencies",
    escalation:
      "A campaign spending 50% over its daily budget is paused by the account lead, not left running.",
    id: "agencies-ad-performance-alerts",
    kpi: "Campaigns that stay within their agreed cost per result.",
    steps: [
      "Check each live campaign's spend and results each day.",
      "Find any campaign whose cost per result is over the threshold.",
      "Post the alert with the campaign, the numbers and the suggested action.",
      "Log each alert and what the account lead decided against the campaign.",
    ],
    summary:
      "Alert the account lead the same day when a campaign's cost per result drifts beyond the agreed threshold.",
    title: "Ad performance alerts",
    toolkits: [GA, SLACK],
    trigger: "Daily, after the platforms refresh their numbers.",
  },
  {
    approval:
      "Every message to an influencer is approved by the account lead before it is sent.",
    category: "agencies",
    escalation:
      "An influencer who does not reply to two messages is closed out in the tracker.",
    id: "agencies-influencer-outreach",
    kpi: "Agreed collaborations per 100 contacts.",
    steps: [
      "Log each influencer contacted, their audience and their rate.",
      "Send the approved outreach message.",
      "Send one follow-up after a week if there is no reply.",
      "Record each agreed collaboration and its terms.",
    ],
    summary:
      "Track each influencer from first contact to an agreed collaboration, with one follow-up and clear terms.",
    title: "Influencer outreach",
    toolkits: [GMAIL, SHEETS],
    trigger: "When a new influencer is added to the shortlist.",
  },
  {
    approval:
      "Each reminder is sent from the account lead's name after they have checked the list.",
    category: "agencies",
    escalation:
      "A client approval outstanding for five working days is raised to the account lead to call.",
    id: "agencies-client-approval-reminders",
    kpi: "Approvals returned within two working days.",
    steps: [
      "List creative items waiting for client approval for more than two working days.",
      "Email each client a reminder with the items and the deadline.",
      "Alert the account lead of any item still waiting after five working days.",
      "Record each approval against the item once it arrives.",
    ],
    summary:
      "Chase client approvals within two working days, so creative does not sit idle waiting for a reply.",
    title: "Client approval reminders",
    toolkits: [GMAIL, SLACK],
    trigger: "Daily, for items waiting on client approval.",
  },
  {
    approval:
      "Timesheet reminders are automatic; any change to a recorded time is made by the employee's manager.",
    category: "agencies",
    escalation:
      "A team member with no hours logged for two days is raised to their manager.",
    id: "agencies-time-tracking-reminders",
    kpi: "Timesheets complete by Friday, for every team member.",
    steps: [
      "List team members with no hours logged this week.",
      "Post a reminder to each with the outstanding days.",
      "Send the manager the totals for the week by Friday.",
      "Flag any team member with a timesheet still missing on Friday afternoon.",
    ],
    summary:
      "Keep time records complete each week with a reminder for anyone behind, and totals to their managers by Friday.",
    title: "Time tracking reminders",
    toolkits: [HARVEST, SLACK],
    trigger: "Every Wednesday and Friday afternoon.",
  },
  {
    approval:
      "Each proposal is reviewed by the partner before it is sent to a prospect.",
    category: "agencies",
    escalation:
      "A proposal not signed within ten working days is followed up by the partner, not by automatic reminder.",
    id: "agencies-new-business-proposals",
    kpi: "Proposals signed, and days from proposal to signature.",
    steps: [
      "Create the proposal from the template, with the scope, price and timeline.",
      "Send it to the partner for review.",
      "On approval, send it through PandaDoc for e-signature.",
      "Chase any unsigned proposal after three working days.",
    ],
    summary:
      "Send each prospect a reviewed proposal for e-signature, and chase unsigned ones at three days.",
    title: "New business proposals",
    toolkits: [PANDADOC, GMAIL, HUBSPOT],
    trigger: "When a prospect asks for a proposal.",
  },
  {
    approval:
      "The audit summary is reviewed by the account lead before it is sent to the client.",
    category: "agencies",
    escalation:
      "A critical finding such as a broken checkout or a security issue is sent to the client at once, not held for the report.",
    id: "agencies-website-audit-reports",
    kpi: "Audit actions the client completes in the next quarter.",
    steps: [
      "Collect the audit findings, grouped by impact.",
      "Write the summary: the top five issues and what each one costs.",
      "Send the summary to the account lead for review.",
      "On approval, email the report and the priority list to the client.",
    ],
    summary:
      "Send each client a website audit with its top five issues ranked by impact, reviewed first.",
    title: "Website audit reports",
    toolkits: [DOCS, GMAIL, GA],
    trigger: "When an audit is completed.",
  },
  {
    approval:
      "Each newsletter is approved by the client before it goes to their audience.",
    category: "agencies",
    escalation:
      "A newsletter with an unapproved offer or a broken link is held and the client is told.",
    id: "agencies-email-newsletter-for-clients",
    kpi: "Open rate and click rate against the client's last three sends.",
    steps: [
      "Draft the newsletter from the client's content and their brand guide.",
      "Send the draft to the client for approval.",
      "On approval, send it to the client's audience in Mailchimp.",
      "Report the opens and clicks to the client a week later.",
    ],
    summary:
      "Send each client's audience a monthly newsletter from their content, approved by the client before it goes out.",
    title: "Email newsletter for clients",
    toolkits: [MAILCHIMP, GMAIL, DOCS],
    trigger: "On the agreed send date each month.",
  },
  {
    approval:
      "Each freelancer is confirmed by the account lead, and the NDA is signed before any client material is shared.",
    category: "agencies",
    escalation:
      "A freelancer who has not signed the NDA before the first task is not given client access.",
    id: "agencies-freelancer-onboarding",
    kpi: "Freelancers productive within two days of starting.",
    steps: [
      "Create the freelancer's workspace page from the template.",
      "Send the brand guide and the NDA for signature.",
      "Add them to the project channel once the NDA is signed.",
      "Book a kick-off call and send the agenda.",
    ],
    summary:
      "Onboard each freelancer with the brand guide and a signed NDA before they see any client material.",
    title: "Freelancer onboarding",
    toolkits: [NOTION, SLACK, GMAIL, DOCUSIGN],
    trigger: "When a freelancer is confirmed for a project.",
  },
  {
    approval:
      "The status board is reviewed by the account lead before it goes to the client.",
    category: "agencies",
    escalation:
      "A blocked item with no owner is assigned to the account lead the same day.",
    id: "agencies-project-status-board",
    kpi: "Projects on track against their plan, each week.",
    steps: [
      "Pull each live project's task status from Asana.",
      "Mark every project on track, at risk or blocked against its plan.",
      "Post the status board to the team channel after review.",
      "Flag blocked items with their owners.",
    ],
    summary:
      "Give the team a weekly status board for every live project, with blocked items flagged and owned.",
    title: "Project status board",
    toolkits: [ASANA, SLACK],
    trigger: "Every Monday at 9am.",
  },
  {
    approval:
      "Each media plan is approved by the client before any budget is committed.",
    category: "agencies",
    escalation:
      "A plan over the client's budget is not sent until the account lead has revised it.",
    id: "agencies-media-plan-approvals",
    kpi: "Media plans approved first time, and budget spent against plan.",
    steps: [
      "Build the media plan from the agreed budget and target audience.",
      "Check the plan is within the client's budget, with the split by channel.",
      "Send the plan to the client for approval.",
      "Record the approval and the budget committed.",
    ],
    summary:
      "Send each client a media plan with the budget split by channel, and record the approval before any money is committed.",
    title: "Media plan approvals",
    toolkits: [SHEETS, GMAIL],
    trigger: "When a campaign brief is approved.",
  },
  {
    approval:
      "The competitor summary is reviewed by the account lead before it is shared with the client.",
    category: "agencies",
    escalation:
      "A competitor launching a directly competing offer is flagged to the account lead at once.",
    id: "agencies-competitor-ad-monitoring",
    kpi: "Competitor moves reported to clients within a week.",
    steps: [
      "Collect each competitor's new ads from the ad libraries.",
      "Log each ad with its message, format and offer in the tracker.",
      "Write a weekly highlights summary for the account lead.",
      "Send the approved highlights to the client.",
    ],
    summary:
      "Track competitors' new ads each week, and share the highlights with clients after the account lead's review.",
    title: "Competitor ad monitoring",
    toolkits: [SHEETS, SLACK, GMAIL],
    trigger: "Every Friday.",
  },
  {
    approval:
      "The agenda and the questionnaire are approved by the account lead before they go to the client.",
    category: "agencies",
    escalation:
      "A client who does not book the kick-off within a week is contacted by the account lead.",
    id: "agencies-client-onboarding-kick-off",
    kpi: "Kick-offs held within a week of signing, and the brief completed.",
    steps: [
      "Book the kick-off in the calendar with the client and the account lead.",
      "Create the client's workspace with the brief and the goals.",
      "Email the client the agenda and the onboarding questionnaire.",
      "Log the answers against the workspace before the call.",
    ],
    summary:
      "Run each new client's kick-off with a booked call, a workspace and a questionnaire done before the first meeting.",
    title: "Client onboarding kick-off",
    toolkits: [CAL, NOTION, GMAIL],
    trigger: "When a client's contract is signed.",
  },
  {
    approval:
      "Each asset is shared only with a client who has an approved project, and only from the brand folder.",
    category: "agencies",
    escalation:
      "A request for an unreleased or confidential asset is held and the account lead is asked to confirm.",
    id: "agencies-brand-asset-requests",
    kpi: "Asset requests answered within one working day.",
    steps: [
      "Read the request and check the requester is on an approved project.",
      "Find the asset in the client's brand folder.",
      "Share the link with the requester and log the request.",
      "Check the asset is still current before sharing it.",
    ],
    summary:
      "Answer each brand asset request from the approved brand folder, and log who received what.",
    title: "Brand asset requests",
    toolkits: [DRIVE, SLACK],
    trigger: "When a brand asset request is posted.",
  },
];
