// Business-grade versions of construction and healthcare recipes. Each keeps the id of the first-draft
// recipe it replaces. Healthcare recipes never give clinical advice: anything clinical stays with a clinician.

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
const TWILIO = app("Twilio", "twilio");
const DOCUSIGN = app("DocuSign", "docusign");
const TRELLO = app("Trello", "trello");
const TYPEFORM = app("Typeform", "typeform");
const MAILCHIMP = app("Mailchimp", "mailchimp");
const ZENDESK = app("Zendesk", "zendesk");
const CLOCKIFY = app("Clockify", "clockify");
const GBP = app("Google Business Profile", "googlebusinessprofile");

export const BUSINESS5_CATEGORIES: RecipeCategory[] = [
  { id: "construction", label: "Construction & contractors" },
  { id: "healthcare", label: "Clinics & healthcare" },
];

export const BUSINESS5_RECIPES: Recipe[] = [
  {
    approval:
      "Each quote is approved by the estimator before it is sent, and any change to scope is written into it first.",
    category: "construction",
    escalation:
      "A quote with no scope or site visit recorded is held until the estimator completes it.",
    id: "construction-quote-follow-up",
    kpi: "Quotes accepted within 30 days, and value of quotes still open.",
    steps: [
      "List quotes sent more than five days ago with no reply.",
      "Draft a follow-up that restates the scope and the validity date.",
      "Send the draft to the estimator for approval.",
      "On approval, send the follow-up and offer a site visit.",
      "Record the outcome on the deal and close quotes that expire.",
    ],
    summary:
      "Chase each open quote after five days with the scope restated and a site visit offered, approved by the estimator.",
    title: "Quote follow-up",
    toolkits: [HUBSPOT, GMAIL, CALENDLY],
    trigger: "Daily, for quotes sent five or more days ago with no reply.",
  },
  {
    approval:
      "Each survey booking is confirmed by the site manager, who checks access before the client is texted.",
    category: "construction",
    escalation:
      "A survey with no access confirmed the day before is postponed and the client is told the same day.",
    id: "construction-site-visit-scheduling",
    kpi: "Surveys completed on the first booked date.",
    steps: [
      "Find free survey slots for the crew in the calendar.",
      "Offer the client the slots and confirm the one they choose.",
      "Send the client the time and what to have ready on the day.",
      "Text the morning-of reminder with the crew's arrival window.",
    ],
    summary:
      "Book site surveys around the crew's calendar, and send the client what they need to have ready.",
    title: "Site visit scheduling",
    toolkits: [CAL, TWILIO, GMAIL],
    trigger: "When a quote is accepted, or a survey is requested.",
  },
  {
    approval:
      "The report is checked by the site manager before it goes to the client; photos are added only after they are reviewed.",
    category: "construction",
    escalation:
      "An accident, near-miss or damage is reported to the site manager and the safety lead at once, not held for the report.",
    id: "construction-daily-site-report",
    kpi: "Daily reports submitted by end of day, per site.",
    steps: [
      "Collect the day's notes, photos and labour from each site lead.",
      "Fill the site report template: progress, labour, deliveries and issues.",
      "Send the report to the site manager for checking.",
      "On approval, post it to the project channel and file it in the project folder.",
    ],
    summary:
      "Give each project a daily report of progress, labour, deliveries and issues, checked by the site manager.",
    title: "Daily site report",
    toolkits: [DOCS, SLACK, DRIVE],
    trigger: "At the end of each working day, for each active site.",
  },
  {
    approval:
      "Each subcontractor's booking is confirmed by the site manager, who checks the scope and the materials.",
    category: "construction",
    escalation:
      "A subcontractor who does not confirm within a day is replaced from the approved list.",
    id: "construction-subcontractor-booking",
    kpi: "Trades on site on the agreed start date.",
    steps: [
      "Read the programme from the project board and the trade needed.",
      "Email each subcontractor their start date, the site notes and the scope.",
      "Confirm their start in the calendar once they reply.",
      "Tell the site manager of any trade not yet confirmed.",
    ],
    summary:
      "Confirm each subcontractor's start date, scope and site notes, and flag any trade still unconfirmed.",
    title: "Subcontractor booking",
    toolkits: [GMAIL, CAL, TRELLO],
    trigger: "When a project programme is updated.",
  },
  {
    approval:
      "A late delivery is escalated to the buyer for a decision; no order is cancelled automatically.",
    category: "construction",
    escalation:
      "A delivery that will miss a critical-path date is raised to the project manager the same day.",
    id: "construction-materials-order-chase",
    kpi: "Deliveries on the confirmed date.",
    steps: [
      "List material orders past their confirmed delivery date.",
      "Email each supplier for a firm new date.",
      "Alert the site lead of any delay and its effect on the programme.",
      "Update the order status in the project sheet.",
    ],
    summary:
      "Chase every late material order for a firm date, and tell the site lead when a delay touches the programme.",
    title: "Materials order chase",
    toolkits: [GMAIL, SHEETS, SLACK],
    trigger: "Daily, for orders past their confirmed delivery date.",
  },
  {
    approval:
      "Every change order is signed by the client through DocuSign before the work is added to the invoice.",
    category: "construction",
    escalation:
      "Work started before a change order is signed is stopped, and the project manager is told.",
    id: "construction-change-order-approval",
    kpi: "Change orders signed before the work starts.",
    steps: [
      "Draft the change order with the description, the cost and the time impact.",
      "Send it to the project manager for checking.",
      "Send it through DocuSign for the client's signature.",
      "On signature, add the approved amount to the job's invoice schedule.",
    ],
    summary:
      "Send every variation to the client for signature before work starts, and add it to the invoice once it is signed.",
    title: "Change order approval",
    toolkits: [DOCUSIGN, GMAIL, QUICKBOOKS],
    trigger: "When a variation to the scope is agreed on site.",
  },
  {
    approval:
      "Each invoice is checked by the project manager against the certified milestone before it is sent.",
    category: "construction",
    escalation:
      "A milestone not certified within seven days of completion is raised to the project manager.",
    id: "construction-progress-invoicing",
    kpi: "Milestone invoices sent within two days of certification.",
    steps: [
      "Read each milestone the project manager has signed off.",
      "Create the invoice for the certified amount with the payment terms.",
      "Send the invoice to the project manager for checking.",
      "On approval, email the invoice to the client and log it.",
    ],
    summary:
      "Invoice each certified milestone within two days, checked against the sign-off before it goes to the client.",
    title: "Progress invoicing",
    toolkits: [QUICKBOOKS, GMAIL],
    trigger: "When a milestone is certified in the project system.",
  },
  {
    approval:
      "Any failed check is reported to the site manager, who decides whether work stops.",
    category: "construction",
    escalation:
      "A critical failure such as a missing edge protection is reported to the site manager immediately, by phone.",
    id: "construction-safety-checklist",
    kpi: "Daily checklists completed on every site, and failures closed within 24 hours.",
    steps: [
      "Send each site lead the morning safety checklist.",
      "Log each site's results in the safety sheet.",
      "Post any failed check to the safety channel with its location.",
      "Track each failure to a closed action.",
    ],
    summary:
      "Run each site's daily safety check, log every result, and track each failure to a closed action.",
    title: "Safety checklist",
    toolkits: [TYPEFORM, SLACK, SHEETS],
    trigger: "Each morning before work starts, for each active site.",
  },
  {
    approval:
      "Permit renewals are submitted by the site manager after they confirm the paperwork.",
    category: "construction",
    escalation:
      "An inspection with no permit confirmed a week before is raised to the project manager to stop the work.",
    id: "construction-permit-deadline-tracker",
    kpi: "Inspections passed first time, and permits renewed before expiry.",
    steps: [
      "Read each permit and inspection date from the register.",
      "Add inspection reminders to the calendar seven days before.",
      "Email the site manager the week ahead with what must be ready.",
      "Record each inspection outcome in the register.",
    ],
    summary:
      "Track every permit and inspection date, with the site manager warned a week ahead of what must be ready.",
    title: "Permit deadline tracker",
    toolkits: [CAL, GMAIL, SHEETS],
    trigger: "Daily, for permits and inspections due within 14 days.",
  },
  {
    approval:
      "Each snag is signed off by the site manager before the client is told the item is closed.",
    category: "construction",
    escalation:
      "A snag open more than ten days is raised to the project manager and the trade's supervisor.",
    id: "construction-snag-list",
    kpi: "Snags closed before practical completion.",
    steps: [
      "Create a card for each snag with photos and its location.",
      "Assign it to the trade responsible.",
      "Email the client when all items in their section are closed.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Track every snag to closure with photos and an owner, and tell the client when their items are done.",
    title: "Snag list",
    toolkits: [TRELLO, SLACK, GMAIL],
    trigger: "When a snag is raised at inspection.",
  },
  {
    approval:
      "Each proposal is written by the estimator and checked before it is sent to the prospect.",
    category: "construction",
    escalation:
      "A website enquiry with no project details is answered with a short form, not a quote.",
    id: "construction-lead-intake-from-website",
    kpi: "Enquiries answered within one working day.",
    steps: [
      "Read the quote request from the website form.",
      "Create the deal in HubSpot and assign it to an estimator.",
      "Send the client a confirmation and the next steps.",
      "Book the estimator's site visit in the calendar.",
    ],
    summary:
      "Turn each website quote request into a deal, assign it to an estimator, and confirm the next steps to the client.",
    title: "Lead intake from website",
    toolkits: [TYPEFORM, HUBSPOT, GMAIL],
    trigger: "As each quote request is submitted.",
  },
  {
    approval:
      "Each review request is sent by the project manager after the handover is signed off.",
    category: "construction",
    escalation:
      "A client with an open snag or complaint is removed from the review request and called by the project manager.",
    id: "construction-job-completion-survey",
    kpi: "Completed jobs rated four stars or above, and public reviews received.",
    steps: [
      "Send the client the completion survey a day after handover.",
      "Send a review request to clients who rate the job highly.",
      "Log low scores for the project manager to call.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Survey each client after handover, invite the happy ones to review, and call the unhappy ones.",
    title: "Job completion survey",
    toolkits: [TYPEFORM, GBP, GMAIL],
    trigger: "One day after a job is handed over.",
  },
  {
    approval:
      "Timesheets are approved by the site manager each week before payroll sees them.",
    category: "construction",
    escalation:
      "Hours with no job code, or over the working-time limit, are held for the site manager to confirm.",
    id: "construction-crew-timesheets",
    kpi: "Timesheets approved by the payroll cut-off.",
    steps: [
      "Pull each crew member's hours from time tracking.",
      "Summarise them by person and by job code.",
      "Send the site manager the summary for approval.",
      "Email the approved sheet to the accountant for payroll.",
    ],
    summary:
      "Collect each crew's hours by job each week, approved by the site manager and sent to payroll on time.",
    title: "Crew timesheets",
    toolkits: [CLOCKIFY, SHEETS, GMAIL],
    trigger: "Each Friday at 3pm.",
  },
  {
    approval:
      "Each return is checked by the equipment controller, who signs off the condition before the hire is closed.",
    category: "construction",
    escalation:
      "Equipment not returned after its hire end date is escalated to the site manager the same day.",
    id: "construction-equipment-hire-returns",
    kpi: "Hire equipment returned by its end date.",
    steps: [
      "Read each hire return date from the hire register.",
      "Message the holder the day before the return is due.",
      "Escalate any item overdue to the site manager.",
      "Record the return and its condition.",
    ],
    summary:
      "Remind the holder the day before each hire return is due, and escalate any that go overdue.",
    title: "Equipment hire returns",
    toolkits: [CAL, GMAIL, SLACK],
    trigger: "Daily, for hire returns due within two days.",
  },
  {
    approval:
      "The pipeline review is held with the estimator and the commercial lead; no bid is withdrawn automatically.",
    category: "construction",
    escalation:
      "A bid over the value threshold with no decision after two weeks is raised to the commercial lead.",
    id: "construction-bid-pipeline-review",
    kpi: "Value of bids won against bids submitted.",
    steps: [
      "Pull each open bid and its value from HubSpot.",
      "Update the pipeline sheet with the stage and the next step.",
      "Post the weekly total and the bids needing a decision to the sales channel.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Review open bids each week by value and stage, and post the bids that need a decision.",
    title: "Bid pipeline review",
    toolkits: [HUBSPOT, SHEETS, SLACK],
    trigger: "Every Monday at 9am.",
  },
  {
    approval:
      "Each access request is approved by the site manager before the visitor is booked in.",
    category: "construction",
    escalation:
      "A visitor with no induction recorded is not allowed on site until the site manager clears it.",
    id: "construction-site-access-requests",
    kpi: "Visitors inducted before they arrive on site.",
    steps: [
      "Collect each visitor's name, company and visit date.",
      "Book their induction slot in the calendar.",
      "Confirm access with the site manager and the visitor.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Book every visitor's induction before they arrive, and confirm access with the site manager.",
    title: "Site access requests",
    toolkits: [GMAIL, CAL, SLACK],
    trigger: "When a visitor's access is requested.",
  },
  {
    approval:
      "Each claim is reviewed by the project manager before the trade is instructed to attend.",
    category: "construction",
    escalation:
      "A claim about a structural or safety defect is raised to the project manager at once, not queued.",
    id: "construction-warranty-claims",
    kpi: "Warranty claims resolved within the contract period.",
    steps: [
      "Create a card for each callback with the client's description and photos.",
      "Book the repair visit with the responsible trade.",
      "Close the card once the client confirms the repair.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Log each warranty callback, book the repair in time, and close it only when the client confirms.",
    title: "Warranty claims",
    toolkits: [TRELLO, GMAIL, SHEETS],
    trigger: "When a client reports a defect within the warranty period.",
  },
  {
    approval:
      "The closeout pack is checked by the project manager before it is sent for the client's sign-off.",
    category: "construction",
    escalation:
      "A missing certificate or manual at closeout is raised to the project manager before the pack is sent.",
    id: "construction-project-closeout-pack",
    kpi: "Closeout packs accepted at the first submission.",
    steps: [
      "Collect the certificates, drawings and manuals from the project folder.",
      "Check the pack against the contract's list of closeout documents.",
      "Assemble and index the pack.",
      "Send it to the client through DocuSign for sign-off.",
    ],
    summary:
      "Assemble the closeout pack from the contract's list, check it, and send it to the client for sign-off.",
    title: "Project closeout pack",
    toolkits: [DRIVE, DOCUSIGN, GMAIL],
    trigger: "When practical completion is reached.",
  },
  {
    approval:
      "The forecast is reviewed by the finance lead before it is shared with directors.",
    category: "construction",
    escalation:
      "A forecast showing cash below the minimum for the next four weeks is raised to the finance lead the same day.",
    id: "construction-cashflow-forecast",
    kpi: "Forecast accuracy against actual receipts and payments.",
    steps: [
      "Pull open invoices and their expected payment dates from QuickBooks.",
      "Add the planned payments for the next eight weeks.",
      "Update the forecast sheet and compare with last week.",
      "Post any low-balance warning to the finance channel.",
    ],
    summary:
      "Forecast eight weeks of receipts and payments each Monday, and warn finance of any low-balance week.",
    title: "Cashflow forecast",
    toolkits: [SHEETS, QUICKBOOKS, SLACK],
    trigger: "Every Monday at 8am.",
  },
  {
    approval:
      "Each supplier query is sent by the buyer; price increases are approved before the quote is revised.",
    category: "construction",
    escalation:
      "An increase over the threshold on a live job is raised to the project manager before the order is placed.",
    id: "construction-supplier-price-watch",
    kpi: "Price increases caught before they reach a job's margin.",
    steps: [
      "Read each supplier's new price list from the email.",
      "Compare it with the current rates on the materials list.",
      "Flag changes above five percent to the buyer.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Compare each supplier's price list with current rates when it arrives, and flag any rise above five percent.",
    title: "Supplier price watch",
    toolkits: [GMAIL, SHEETS],
    trigger: "When a supplier price list is received.",
  },
  {
    approval:
      "Every clinical message is written or approved by a clinician; reminders are automatic and contain no clinical content.",
    category: "healthcare",
    escalation:
      "A patient who reports symptoms in any reply is passed to a clinician at once, and the automated message stops.",
    id: "healthcare-appointment-reminders",
    kpi: "Attendance rate for booked appointments.",
    steps: [
      "Read tomorrow's appointments from the practice calendar.",
      "Text each patient the time, the clinic address and how to cancel.",
      "Email the pre-visit form where one is needed.",
      "Pass any reply that mentions symptoms to a clinician.",
    ],
    summary:
      "Remind patients of tomorrow's appointment with the time and address, and pass any symptom reply to a clinician.",
    title: "Appointment reminders",
    toolkits: [TWILIO, CAL, GMAIL],
    trigger: "Daily, at 5pm, for appointments the next day.",
  },
  {
    approval:
      "Rebooking messages are sent by reception; any clinical follow-up is decided by a clinician.",
    category: "healthcare",
    escalation:
      "A patient who missed an appointment and has a clinical concern is passed to a clinician, not offered a slot.",
    id: "healthcare-no-show-follow-up",
    kpi: "No-shows rebooked within seven days.",
    steps: [
      "List appointments missed today.",
      "Text each patient a friendly rebooking message with the booking link.",
      "Offer the next available slot after two days without a reply.",
      "Log every rebooking against the patient record.",
    ],
    summary:
      "Rebook each missed appointment within a week, with no clinical detail in the message and any clinical concern passed on.",
    title: "No-show follow-up",
    toolkits: [TWILIO, CALENDLY, GMAIL],
    trigger: "Daily, for appointments missed that day.",
  },
  {
    approval:
      "Recall lists are approved by the clinical lead before any patient is contacted.",
    category: "healthcare",
    escalation:
      "A patient recalled for a clinical reason is contacted by a clinician, not an automated sequence.",
    id: "healthcare-recall-reminders",
    kpi: "Patients returning for their due check-up.",
    steps: [
      "List patients due a routine recall from the practice system.",
      "Email each the booking link with the reason for the check-up.",
      "Text those who have not replied after two weeks.",
      "Log every booking against the recall.",
    ],
    summary:
      "Invite each patient due a routine check-up to book, with a text for those who have not replied.",
    title: "Recall reminders",
    toolkits: [GMAIL, TWILIO, SHEETS],
    trigger: "Weekly, for patients due a routine recall.",
  },
  {
    approval:
      "The intake form is designed and approved by the practice manager and the clinical lead.",
    category: "healthcare",
    escalation:
      "A form that reports a serious condition is flagged to a clinician the same day.",
    id: "healthcare-new-patient-intake",
    kpi: "Intake forms returned before the first appointment.",
    steps: [
      "Send each new patient the intake form link before their first visit.",
      "File the completed form in the patient's secure folder.",
      "Remind any patient who has not returned the form two days before.",
      "Flag any form with a serious condition to a clinician.",
    ],
    summary:
      "Send each new patient their intake form before the first visit, filed securely and chased if it is late.",
    title: "New patient intake",
    toolkits: [TYPEFORM, DRIVE, GMAIL],
    trigger: "When a new patient is booked.",
  },
  {
    approval:
      "Every refill request is decided by a clinician; the system only routes it and reports the outcome.",
    category: "healthcare",
    escalation:
      "A request that a clinician has not answered within one working day is raised to the clinical lead.",
    id: "healthcare-prescription-refill-requests",
    kpi: "Refill requests answered within one working day.",
    steps: [
      "Read each refill request from the patient.",
      "Send it to the clinician's queue with the patient's record.",
      "Email the patient once the clinician has responded.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Route each refill request to a clinician and tell the patient the outcome, with no decision made by the system.",
    title: "Prescription refill requests",
    toolkits: [GMAIL, SLACK],
    trigger: "When a refill request is received.",
  },
  {
    approval:
      "This recipe tells staff a result is ready; it never shares the result itself.",
    category: "healthcare",
    escalation:
      "A result not reviewed within two working days is escalated to the clinical lead.",
    id: "healthcare-lab-result-notifications",
    kpi: "Results reviewed by a clinician within two working days.",
    steps: [
      "Read the result-ready notification from the lab system.",
      "Alert the reviewing clinician in the team channel.",
      "Notify the front desk to contact the patient to book a review.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Tell the reviewing clinician when a result is ready, and ask reception to book the patient in, without sharing the result.",
    title: "Lab result notifications",
    toolkits: [SLACK, TWILIO],
    trigger: "When a lab result becomes available.",
  },
  {
    approval:
      "A coverage gap is reported to the patient by the front desk; no treatment is changed on the basis of it.",
    category: "healthcare",
    escalation:
      "A patient with no active cover for a booked treatment is told before the appointment, not on the day.",
    id: "healthcare-insurance-verification",
    kpi: "Appointments with cover verified before the visit.",
    steps: [
      "List tomorrow's patients who have insurance on file.",
      "Request verification from each insurer.",
      "Flag any patient without active cover to the front desk.",
      "Record the verification reference against the appointment.",
    ],
    summary:
      "Verify each patient's insurance before their appointment, and flag any gap to the front desk in time.",
    title: "Insurance verification",
    toolkits: [SHEETS, GMAIL, SLACK],
    trigger: "Daily, for appointments in the next two days.",
  },
  {
    approval:
      "Each statement is checked by the practice manager before it is sent; payment plans need the manager's approval.",
    category: "healthcare",
    escalation:
      "A balance unpaid after two statements is referred to the practice manager, not chased further by automation.",
    id: "healthcare-billing-statements",
    kpi: "Balances collected within 30 days of the statement.",
    steps: [
      "Pull each patient's unpaid balance from the practice system.",
      "Email each patient a statement with a payment link.",
      "Log each payment on receipt against the account.",
      "Pass balances still unpaid after 30 days to the practice manager.",
    ],
    summary:
      "Send each patient a statement with a payment link, and pass unpaid balances to the practice manager after 30 days.",
    title: "Billing statements",
    toolkits: [STRIPE, GMAIL, QUICKBOOKS],
    trigger: "On the first working day of each month, for unpaid balances.",
  },
  {
    approval:
      "Each rota is published by the practice manager after they confirm cover for every session.",
    category: "healthcare",
    escalation:
      "A session with no clinician cover is escalated to the practice manager the same day.",
    id: "healthcare-staff-rota",
    kpi: "Sessions covered by the published rota.",
    steps: [
      "Build the rota from staff availability and the session needs.",
      "Post it to the staff channel for confirmation.",
      "Email any shift change to the staff affected.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Publish the weekly rota from staff availability, with every session covered and shift changes sent promptly.",
    title: "Staff rota",
    toolkits: [CAL, SLACK, GMAIL],
    trigger: "Each Friday, for the following week.",
  },
  {
    approval:
      "Each survey is approved by the practice manager; any concern about care is referred to the clinical lead.",
    category: "healthcare",
    escalation:
      "A survey response that describes a clinical concern is passed to the clinical lead, not logged as feedback.",
    id: "healthcare-feedback-survey",
    kpi: "Survey response rate, and average score each month.",
    steps: [
      "Send the patient the survey the day after their visit.",
      "Log each score in the feedback sheet.",
      "Post low scores to the practice manager each week.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Survey each patient the day after their visit, log the scores, and pass any clinical concern to the clinical lead.",
    title: "Feedback survey",
    toolkits: [TYPEFORM, SHEETS, SLACK],
    trigger: "The day after each appointment.",
  },
  {
    approval:
      "Each referral letter is written from the clinician's notes and signed by the clinician before it is sent.",
    category: "healthcare",
    escalation:
      "A referral without the clinician's signed request is not sent.",
    id: "healthcare-referral-letters",
    kpi: "Referral letters sent within one working day of the clinician's request.",
    steps: [
      "Read the clinician's referral request.",
      "Draft the letter from the referral template.",
      "Send the draft to the clinician for signature.",
      "On signature, send it to the specialist and file a copy in the record.",
    ],
    summary:
      "Draft each referral letter from the clinician's notes, signed by the clinician, then send it and file a copy.",
    title: "Referral letters",
    toolkits: [DOCS, GMAIL, DRIVE],
    trigger: "When a clinician requests a referral.",
  },
  {
    approval:
      "The invitation list and wording are approved by the clinical lead before any patient is contacted.",
    category: "healthcare",
    escalation:
      "A patient who asks a clinical question about the vaccine is passed to a clinician, not answered by the campaign.",
    id: "healthcare-vaccination-campaign",
    kpi: "Eligible patients invited, and vaccinations given per batch.",
    steps: [
      "List eligible patients by batch from the practice system.",
      "Text and email each the invitation and the booking link.",
      "Track each booking in the campaign sheet.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Invite eligible patients to vaccination clinics in batches, with questions passed to a clinician.",
    title: "Vaccination campaign",
    toolkits: [TWILIO, GMAIL, SHEETS],
    trigger: "When a vaccination clinic is scheduled.",
  },
  {
    approval:
      "Each order is approved by the practice manager when it is above the spend limit.",
    category: "healthcare",
    escalation:
      "A stock item out of stock with a patient booked for it is raised to the clinical lead the same day.",
    id: "healthcare-supplier-stock-levels",
    kpi: "Stock-outs per month, and order lead time.",
    steps: [
      "Read current stock levels against the minimum for each item.",
      "Draft orders for items below their minimum.",
      "Send orders above the spend limit to the practice manager for approval.",
      "Post the order summary to the team channel.",
    ],
    summary:
      "Reorder clinic stock when it falls below minimum, with orders over the spend limit approved first.",
    title: "Supplier stock levels",
    toolkits: [SHEETS, GMAIL, SLACK],
    trigger: "Daily, for items below their minimum level.",
  },
  {
    approval:
      "Each training booking is confirmed by the clinical lead; no clinician is allowed to lapse on a mandatory course.",
    category: "healthcare",
    escalation:
      "A clinician whose mandatory training expires in seven days is removed from the rota until renewed.",
    id: "healthcare-staff-training-renewals",
    kpi: "Staff with all mandatory training in date.",
    steps: [
      "List staff certificates expiring within sixty days.",
      "Email each staff member the booking options.",
      "Record the new expiry date when a certificate is renewed.",
      "Flag any certificate expiring in seven days to the clinical lead.",
    ],
    summary:
      "Track every staff member's mandatory training and book renewals before the certificates expire.",
    title: "Staff training renewals",
    toolkits: [CAL, GMAIL, DRIVE],
    trigger: "Weekly, for certificates expiring within sixty days.",
  },
  {
    approval:
      "Each newsletter is approved by the practice manager; nothing clinical is included without a clinician's review.",
    category: "healthcare",
    escalation:
      "A newsletter with health advice is held until a clinician has reviewed it.",
    id: "healthcare-patient-newsletter",
    kpi: "Newsletter open rate, and bookings from the newsletter.",
    steps: [
      "Draft the newsletter from the template: opening times, news and seasonal reminders.",
      "Send the draft to the practice manager for approval, and a clinician if it includes health advice.",
      "On approval, send it to the patient list in Mailchimp.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Send patients a monthly newsletter with opening times and news, with any health advice reviewed by a clinician first.",
    title: "Patient newsletter",
    toolkits: [MAILCHIMP, GMAIL, DOCS],
    trigger: "On the first working day of each month.",
  },
  {
    approval:
      "Each complaint response is reviewed by the practice manager; clinical complaints go to the clinical lead.",
    category: "healthcare",
    escalation:
      "A complaint about clinical care is passed to the clinical lead at once, not handled as an ordinary complaint.",
    id: "healthcare-complaint-logging",
    kpi: "Complaints acknowledged within two working days.",
    steps: [
      "Create a ticket from the complaint email.",
      "Acknowledge it to the patient within two working days.",
      "Assign it to the practice manager, or to the clinical lead if clinical.",
      "Track it to resolution and log the outcome.",
    ],
    summary:
      "Log every complaint, acknowledge it within two working days, and route clinical complaints to the clinical lead.",
    title: "Complaint logging",
    toolkits: [ZENDESK, GMAIL, SLACK],
    trigger: "When a complaint is received.",
  },
  {
    approval:
      "The link email is sent by reception; a clinician must confirm the patient is suitable for a virtual visit.",
    category: "healthcare",
    escalation:
      "A patient who cannot join the virtual visit is offered a phone or in-person slot by reception.",
    id: "healthcare-telehealth-link-sending",
    kpi: "Virtual visits started on time.",
    steps: [
      "Read tomorrow's virtual appointments and confirm the clinician has agreed suitability.",
      "Email each patient the joining link and the technical checks.",
      "Text the link again thirty minutes before the appointment.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Send each patient their virtual visit link with the checks they need, once a clinician has confirmed suitability.",
    title: "Telehealth link sending",
    toolkits: [CAL, GMAIL, TWILIO],
    trigger: "The day before each virtual appointment.",
  },
  {
    approval:
      "The opening checklist is completed by the clinic lead; a failed equipment check stops the clinic until it is resolved.",
    category: "healthcare",
    escalation:
      "A failed equipment or safety check is reported to the clinic lead before any patient is seen.",
    id: "healthcare-clinic-opening-checklist",
    kpi: "Clinics opened on time with every check completed.",
    steps: [
      "Post the opening checklist to the team channel each morning.",
      "Log the completed checks in the checklist sheet.",
      "Email the clinic lead any check that has failed.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Run the morning checks for equipment and rooms before the first patient, and report any failure at once.",
    title: "Clinic opening checklist",
    toolkits: [SLACK, SHEETS, GMAIL],
    trigger: "Each morning, before the first appointment.",
  },
  {
    approval:
      "Travel details are sent by reception; no travel advice that depends on a patient's condition is given automatically.",
    category: "healthcare",
    escalation:
      "A patient who needs transport for a medical reason is referred to the practice team, not given generic directions.",
    id: "healthcare-patient-travel-reminders",
    kpi: "Patients arriving on time for their appointment.",
    steps: [
      "List patients with a longer journey tomorrow.",
      "Text each the clinic address, parking and the public transport options.",
      "Email the directions and the arrival time.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Give patients travelling a long way the address, parking and arrival time the day before their appointment.",
    title: "Patient travel reminders",
    toolkits: [TWILIO, GMAIL, CAL],
    trigger: "The day before appointments for patients travelling a long way.",
  },
  {
    approval:
      "Each offer is made by reception in the order of the waiting list; no slot is offered out of turn.",
    category: "healthcare",
    escalation:
      "A cancelled slot that is not taken within two hours is returned to the clinic lead to reallocate.",
    id: "healthcare-waiting-list-offers",
    kpi: "Cancelled slots filled within two hours.",
    steps: [
      "Find the cancelled slot in the clinic calendar.",
      "Offer it to the first patient on the waiting list.",
      "Move to the next patient if there is no reply within an hour.",
      "Record the outcome against the waiting list entry.",
    ],
    summary:
      "Offer each cancelled slot to the waiting list in order, so no slot is wasted and nobody is skipped.",
    title: "Waiting list offers",
    toolkits: [TWILIO, SHEETS, GMAIL],
    trigger: "When an appointment is cancelled.",
  },
];
