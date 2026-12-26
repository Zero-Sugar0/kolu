// Business-grade versions of dental and restaurant recipes. Each keeps the id of the first-draft recipe it
// replaces. Dental recipes never give clinical advice: clinical questions go to a dentist. Restaurant
// recipes keep food safety records and cash controls with the people responsible for them.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });
const GMAIL = app("Gmail", "gmail");
const CAL = app("Google Calendar", "googlecalendar");
const SHEETS = app("Google Sheets", "googlesheets");
const HUBSPOT = app("HubSpot", "hubspot");
const CALENDLY = app("Calendly", "calendly");
const SLACK = app("Slack", "slack");
const QUICKBOOKS = app("QuickBooks", "quickbooks");
const STRIPE = app("Stripe", "stripe");
const TWILIO = app("Twilio", "twilio");
const DOCUSIGN = app("DocuSign", "docusign");
const TYPEFORM = app("Typeform", "typeform");
const MAILCHIMP = app("Mailchimp", "mailchimp");
const NOTION = app("Notion", "notion");
const GUSTO = app("Gusto", "gusto");
const OPENTABLE = app("OpenTable", "opentable");
const SQUARE = app("Square", "square");
const INSTAGRAM = app("Instagram", "instagram");

export const BUSINESS6_CATEGORIES: RecipeCategory[] = [
  { id: "dental", label: "Dental practices" },
  { id: "restaurants", label: "Restaurants & cafés" },
];

export const BUSINESS6_RECIPES: Recipe[] = [
  {
    approval:
      "Recall messages are sent by reception; any clinical follow-up is decided by the dentist.",
    category: "dental",
    escalation:
      "A patient who reports pain or a problem in a reply is passed to the dentist the same day.",
    id: "dental-hygiene-recall",
    kpi: "Patients rebooked for their hygiene visit within six weeks of recall.",
    steps: [
      "List patients due a hygiene visit from the practice system.",
      "Text each patient the booking link with the next available slots.",
      "Email those who have not replied after three days.",
      "Log every booking against the patient's recall date.",
    ],
    summary:
      "Invite each patient due a hygiene visit to book, with a follow-up for anyone who has not replied.",
    title: "Hygiene recall",
    toolkits: [TWILIO, GMAIL, CAL],
    trigger: "Weekly, for patients due a hygiene visit.",
  },
  {
    approval:
      "Each follow-up is written by the treatment coordinator and sent with the dentist's approved plan.",
    category: "dental",
    escalation:
      "A patient who has not accepted a plan after four weeks is called by the treatment coordinator.",
    id: "dental-treatment-plan-follow-up",
    kpi: "Accepted treatment plans, and days from plan to first treatment.",
    steps: [
      "List plans pending for more than a week.",
      "Draft a follow-up with the plan's summary and the financing options.",
      "Send the draft to the treatment coordinator for approval.",
      "On approval, send it and offer a consultation slot.",
    ],
    summary:
      "Follow up each pending treatment plan after a week, with the financing options and a consultation offered.",
    title: "Treatment plan follow-up",
    toolkits: [HUBSPOT, GMAIL, CALENDLY],
    trigger: "Daily, for plans pending more than a week.",
  },
  {
    approval:
      "Each message is approved by the practice manager; no patient's dental history is shared in it.",
    category: "dental",
    escalation:
      "A patient who asks to stop receiving messages is removed from the list at once.",
    id: "dental-patient-reactivation",
    kpi: "Lapsed patients who return within 60 days of the message.",
    steps: [
      "List patients with no visit in eighteen months.",
      "Send each the reactivation offer and a simple way to book.",
      "Track bookings from the campaign in the sheet.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Invite patients who have not visited in eighteen months back, with a simple way to book and no clinical detail.",
    title: "Patient reactivation",
    toolkits: [MAILCHIMP, GMAIL, SHEETS],
    trigger: "Monthly, for patients with no visit in eighteen months.",
  },
  {
    approval:
      "Each review request is sent by reception after the dentist confirms the treatment is complete.",
    category: "dental",
    escalation:
      "A patient who reports a problem is removed from the review request and called by the dentist.",
    id: "dental-smile-review-requests",
    kpi: "Public reviews received per treated patient.",
    steps: [
      "Find patients seen in the last two days for a completed treatment.",
      "Send each a short survey.",
      "Send the review link to those who rate the visit highly.",
      "Pass low ratings to the practice manager.",
    ],
    summary:
      "Ask happy patients for a public review after treatment, and pass any concern to the practice manager.",
    title: "Smile review requests",
    toolkits: [TYPEFORM, GMAIL],
    trigger: "Two days after a completed treatment.",
  },
  {
    approval:
      "The status update is written by the billing lead and sent once the insurer's decision is confirmed.",
    category: "dental",
    escalation:
      "A claim with no insurer response after 30 days is raised to the billing lead.",
    id: "dental-insurance-claim-status",
    kpi: "Claims resolved within 30 days, and patients paid promptly.",
    steps: [
      "List open insurance claims from the billing sheet.",
      "Check each claim's status with the insurer.",
      "Log each status in the sheet.",
      "Tell the patient when the claim is paid, with the amount they owe.",
    ],
    summary:
      "Track each insurance claim to payment, and tell the patient what they owe once the insurer has paid.",
    title: "Insurance claim status",
    toolkits: [GMAIL, SHEETS, SLACK],
    trigger: "Daily, for open claims.",
  },
  {
    approval:
      "Each case update is confirmed by the dentist, and the lab's delay is raised with them.",
    category: "dental",
    escalation:
      "A case overdue by its due date is raised to the dentist and the lab the same day.",
    id: "dental-lab-case-tracking",
    kpi: "Lab cases returned by the due date.",
    steps: [
      "Log each case sent to the lab with its due date.",
      "Chase any case past its due date with the lab.",
      "Alert the dentist when a case returns, so they can fit it.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Track every lab case from sending to fitting, with the dentist alerted when a case is back.",
    title: "Lab case tracking",
    toolkits: [SHEETS, GMAIL, SLACK],
    trigger: "As cases are sent, returned and reach their due date.",
  },
  {
    approval:
      "Slots are held only for urgent patients the reception team has triaged.",
    category: "dental",
    escalation:
      "A patient with severe pain or swelling is seen the same day by the dentist, whatever the slot plan says.",
    id: "dental-emergency-slot-holds",
    kpi: "Urgent patients seen the same day.",
    steps: [
      "Block two same-day slots in the calendar each morning.",
      "Offer them to urgent callers after the reception team has triaged them.",
      "Release any unused slot at noon.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Hold two same-day slots for urgent patients each morning, and release any that go unused by noon.",
    title: "Emergency slot holds",
    toolkits: [CAL, TWILIO, GMAIL],
    trigger: "Each morning, and at noon for unused slots.",
  },
  {
    approval:
      "Each financing decision is made by the lender; the practice only sends the result and starts treatment on approval.",
    category: "dental",
    escalation:
      "A declined application is discussed with the patient by the treatment coordinator, with alternatives.",
    id: "dental-financing-approvals",
    kpi: "Financed treatments started within a week of approval.",
    steps: [
      "Log each financing application and its stage.",
      "Email the patient the lender's decision.",
      "On approval, book the treatment in the calendar.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Tell each patient their financing decision, and book the treatment as soon as it is approved.",
    title: "Financing approvals",
    toolkits: [GMAIL, STRIPE, SHEETS],
    trigger: "When a financing decision is received.",
  },
  {
    approval:
      "The production report is reviewed by the practice manager before the dentist receives it.",
    category: "dental",
    escalation:
      "A month with production more than 20% below the target is flagged to the dentist the same week.",
    id: "dental-monthly-production-report",
    kpi: "Production and collections against target, each month.",
    steps: [
      "Pull production and collections for the month from QuickBooks.",
      "Fill the report sheet with the figures against the target.",
      "Send the draft to the practice manager for review.",
      "On approval, email the summary to the dentist.",
    ],
    summary:
      "Send the dentist the monthly production and collections figures against target, reviewed first.",
    title: "Monthly production report",
    toolkits: [QUICKBOOKS, SHEETS, GMAIL],
    trigger: "On the second working day of each month.",
  },
  {
    approval:
      "The aftercare text for each procedure is the one approved by the dentist; nothing else is sent.",
    category: "dental",
    escalation:
      "A patient who reports bleeding, swelling or fever after treatment is called by the dentist the same day.",
    id: "dental-post-treatment-care-emails",
    kpi: "Patients who received their aftercare instructions the day after treatment.",
    steps: [
      "Pick the approved aftercare instructions for each procedure.",
      "Email them the day after treatment.",
      "Text the practice emergency number.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Send each patient the approved aftercare instructions the day after treatment, with the emergency number.",
    title: "Post-treatment care emails",
    toolkits: [GMAIL, TWILIO],
    trigger: "The day after each procedure.",
  },
  {
    approval:
      "Each thank-you and any reward are approved by the practice manager before they are sent.",
    category: "dental",
    escalation:
      "A reward over the policy limit is not offered without the practice manager's approval.",
    id: "dental-patient-referral-thanks",
    kpi: "New patients from referrals, per month.",
    steps: [
      "Find new patients who named a referrer.",
      "Send the referrer a personal thank-you.",
      "Log the reward against the referral in the sheet.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Thank each patient who refers a new patient, and log any reward against the referral.",
    title: "Patient referral thanks",
    toolkits: [GMAIL, SHEETS],
    trigger: "When a new patient names a referrer.",
  },
  {
    approval:
      "Consent forms are checked by the dentist before a procedure is booked to go ahead.",
    category: "dental",
    escalation:
      "A procedure with no signed consent on the day is not started; the dentist is told at once.",
    id: "dental-consent-form-reminders",
    kpi: "Procedures starting with signed consent in place.",
    steps: [
      "List appointments in three days with no signed consent.",
      "Send the form for signature through DocuSign.",
      "Alert the reception desk to any form still unsigned two days before.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Chase signed consent forms before each procedure, so no treatment starts without consent in place.",
    title: "Consent form reminders",
    toolkits: [DOCUSIGN, GMAIL, CAL],
    trigger: "Daily, for procedures in the next three days.",
  },
  {
    approval:
      "The sequence's messages are approved by the practice manager; the call task is created for a person, not automated.",
    category: "dental",
    escalation:
      "A patient on the sequence who replies with a clinical question is passed to the dentist and the sequence stops.",
    id: "dental-recall-sequence",
    kpi: "Lapsed patients who rebook through the sequence.",
    steps: [
      "Enrol patients overdue for recall.",
      "Send the email first, then the text a week later.",
      "Create a call task for reception after the second message.",
      "Stop the sequence once the patient books.",
    ],
    summary:
      "Run a short recall sequence of email, text and a reception call for overdue patients, stopping once they book.",
    title: "Recall sequence",
    toolkits: [MAILCHIMP, TWILIO, GMAIL],
    trigger: "Weekly, for patients overdue a recall.",
  },
  {
    approval:
      "The KPI sheet is reviewed by the practice manager before it is posted to the team.",
    category: "dental",
    escalation:
      "A cancellation rate above the target for two weeks is raised to the practice manager.",
    id: "dental-practice-kpi-sheet",
    kpi: "Weekly appointments, cancellations and new patients against target.",
    steps: [
      "Pull the week's appointments, cancellations and new patients.",
      "Update the KPI sheet and compare with the last four weeks.",
      "Post the summary to the team channel after review.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Give the practice a weekly view of appointments, cancellations and new patients against the last four weeks.",
    title: "Practice KPI sheet",
    toolkits: [SHEETS, SLACK],
    trigger: "Every Monday at 9am.",
  },
  {
    approval:
      "Each person's onboarding plan is approved by the practice manager before their first day.",
    category: "dental",
    escalation:
      "A missing system login or clinical training record on the first day is raised to the practice manager at once.",
    id: "dental-staff-onboarding",
    kpi: "New staff fully set up by the end of their first week.",
    steps: [
      "Create the new starter's page from the onboarding template.",
      "Email the first-week schedule and what to bring.",
      "Post the welcome to the team channel.",
      "Book their training and check-in meetings.",
    ],
    summary:
      "Set up each new team member with their page, first-week schedule and training before their first day.",
    title: "Staff onboarding",
    toolkits: [NOTION, GMAIL, SLACK],
    trigger: "When a new starter's start date is confirmed.",
  },
  {
    approval:
      "Each service visit is booked by the practice manager; any fault that stops a machine is reported at once.",
    category: "dental",
    escalation:
      "A machine that fails its service is taken out of use until the engineer clears it.",
    id: "dental-equipment-service-schedule",
    kpi: "Equipment serviced on time, and faults found at service.",
    steps: [
      "List equipment due a service in the next 30 days.",
      "Email the engineer the booking request with the equipment list.",
      "Record the service and its date in the register.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Book each piece of surgery equipment's service before it falls due, and record every service.",
    title: "Equipment service schedule",
    toolkits: [CAL, GMAIL, SHEETS],
    trigger: "Weekly, for equipment due a service within 30 days.",
  },
  {
    approval:
      "Each order is checked against the dentist's prescription before it is sent to the lab.",
    category: "dental",
    escalation:
      "An order past its due date is raised to the lab and the dentist the same day.",
    id: "dental-denture-order-tracking",
    kpi: "Orders returned by their due date.",
    steps: [
      "Log each order with its due date and the patient's reference.",
      "Chase any order past its due date with the lab.",
      "Notify the patient when the order is back and ready.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Track each denture or crown order to its return, chase late ones, and tell the patient when it is ready.",
    title: "Denture order tracking",
    toolkits: [SHEETS, GMAIL],
    trigger: "As orders are placed, returned and reach their due date.",
  },
  {
    approval:
      "Feedback is read by the practice manager; no individual patient's answers are shared outside the practice.",
    category: "dental",
    escalation:
      "A response describing a clinical concern is passed to the dentist, not logged as feedback.",
    id: "dental-waiting-room-feedback",
    kpi: "Feedback responses per week, and average score.",
    steps: [
      "Send the feedback form after each visit.",
      "Log each response in the feedback sheet.",
      "Summarise the scores and themes weekly for the manager.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Collect short feedback after each visit, summarised weekly for the practice manager, with clinical concerns passed to the dentist.",
    title: "Waiting room feedback",
    toolkits: [TYPEFORM, SHEETS],
    trigger: "After each visit, and weekly for the summary.",
  },
  {
    approval:
      "Each invoice is approved by the practice manager before it is paid.",
    category: "dental",
    escalation:
      "An invoice over the approval limit, or one with no matching order, is held and the manager is told.",
    id: "dental-vendor-invoice-approval",
    kpi: "Supplier invoices approved and paid on terms.",
    steps: [
      "Read each supplier invoice from the inbox.",
      "Send it to the practice manager for approval.",
      "Record the approved invoices for payment in QuickBooks.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Route every supplier invoice for approval before it is paid, and record each approval against the order.",
    title: "Vendor invoice approval",
    toolkits: [QUICKBOOKS, GMAIL, DOCUSIGN],
    trigger: "As each supplier invoice arrives.",
  },
  {
    approval:
      "The welcome pack is checked by the practice manager; the health questionnaire is reviewed by a dentist.",
    category: "dental",
    escalation:
      "A new patient who discloses a medical condition on the form is flagged to the dentist before their first visit.",
    id: "dental-new-patient-welcome",
    kpi: "New patients with their forms completed before their first visit.",
    steps: [
      "Email the new patient the welcome and the directions.",
      "Send the medical history form.",
      "Remind them to arrive ten minutes early with their forms.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Welcome each new patient with the directions and the medical history form, and flag any disclosed condition to the dentist.",
    title: "New patient welcome",
    toolkits: [GMAIL, TYPEFORM],
    trigger: "When a new patient's first appointment is booked.",
  },
  {
    approval:
      "Every reservation confirmation is sent by the front-of-house manager; changes are made only by the guest or the manager.",
    category: "restaurants",
    escalation:
      "A party larger than the booking rules allow is passed to the manager before it is confirmed.",
    id: "restaurants-table-booking-confirmations",
    kpi: "No-show rate, and bookings confirmed within an hour.",
    steps: [
      "Read each new reservation from the booking system.",
      "Email the guest the confirmation with the menu and the cancellation terms.",
      "Text the guest the day before, asking them to confirm or cancel.",
      "Release any unconfirmed table two hours before service.",
    ],
    summary:
      "Confirm every reservation with the menu and cancellation terms, reminded the day before, and release unconfirmed tables in time.",
    title: "Table booking confirmations",
    toolkits: [OPENTABLE, GMAIL, TWILIO],
    trigger: "As each reservation is made, and the day before each service.",
  },
  {
    approval:
      "Orders are placed by the head chef or the manager; the system drafts them from par levels only.",
    category: "restaurants",
    escalation:
      "A critical item below par on the day of service is raised to the head chef immediately.",
    id: "restaurants-supplier-orders",
    kpi: "Stock-outs during service, and orders placed by the cut-off.",
    steps: [
      "Compare current stock with the par level for each item.",
      "Draft the order for each supplier.",
      "Send the drafts to the head chef for approval.",
      "On approval, email the orders and post the summary to the kitchen channel.",
    ],
    summary:
      "Draft each week's supplier orders from par levels, approved by the head chef before they are sent.",
    title: "Supplier orders",
    toolkits: [GMAIL, SHEETS, SLACK],
    trigger: "Each Wednesday, and when stock falls below par.",
  },
  {
    approval:
      "The summary is posted by the manager; nothing is changed in the till records by this recipe.",
    category: "restaurants",
    escalation:
      "A day with takings more than 25% below the same day last week is flagged to the manager the same evening.",
    id: "restaurants-daily-sales-summary",
    kpi: "Daily takings against the same day last week.",
    steps: [
      "Pull yesterday's sales, covers and best sellers from Square.",
      "Update the daily sheet and compare with the same day last week.",
      "Post the summary to the team channel.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Post each day's takings, covers and best sellers, compared with the same day last week, every morning.",
    title: "Daily sales summary",
    toolkits: [SQUARE, SHEETS, SLACK],
    trigger: "Each morning at 8am, for the previous day.",
  },
  {
    approval:
      "The rota is published by the manager; swaps are approved by the shift lead.",
    category: "restaurants",
    escalation:
      "A shift with no cover by the day before is raised to the manager at once.",
    id: "restaurants-staff-rota-publishing",
    kpi: "Shifts covered on the published rota, and last-minute swaps.",
    steps: [
      "Build the rota from staff availability and the forecast covers.",
      "Post the rota to the staff channel for confirmation.",
      "Email any shift change to the people affected.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Publish the weekly rota from availability and forecast covers, with swaps approved by the shift lead.",
    title: "Staff rota publishing",
    toolkits: [CAL, SLACK, GMAIL],
    trigger: "Each Friday, for the following week.",
  },
  {
    approval:
      "Each proposal is written by the events manager and approved by the owner before it is sent.",
    category: "restaurants",
    escalation:
      "A large private event with a deposit not received in a week is raised to the owner.",
    id: "restaurants-event-booking-enquiries",
    kpi: "Private-dining enquiries converted to a booked event.",
    steps: [
      "Read the enquiry and check the date, the guest count and the budget.",
      "Hold the date in the calendar for seven days.",
      "Send the events manager a draft quote for approval.",
      "On approval, send the quote and chase after three days.",
    ],
    summary:
      "Hold each requested private-dining date and send an approved quote, chased after three days.",
    title: "Event booking enquiries",
    toolkits: [GMAIL, HUBSPOT, CAL],
    trigger: "When a private-dining enquiry is received.",
  },
  {
    approval:
      "Each reply is drafted for the manager to approve and sign; no reply is posted automatically.",
    category: "restaurants",
    escalation:
      "A review that mentions food poisoning, an allergy or a safety issue is passed to the owner at once.",
    id: "restaurants-review-responses",
    kpi: "Reviews answered within 48 hours, and average rating.",
    steps: [
      "Read each new review.",
      "Draft a reply for each, personal and specific to the comment.",
      "Post the drafts to the manager for approval.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Draft a reply to every new review for the manager to approve, with safety and allergy reviews passed to the owner.",
    title: "Review responses",
    toolkits: [GMAIL, SLACK],
    trigger: "As each review is posted.",
  },
  {
    approval:
      "Each log is completed by the kitchen lead; a failed check stops the affected service until it is resolved.",
    category: "restaurants",
    escalation:
      "A fridge or hot-hold reading outside the safe range is reported to the head chef immediately.",
    id: "restaurants-food-safety-checks",
    kpi: "Daily logs completed, and out-of-range readings closed the same day.",
    steps: [
      "Send the kitchen lead the daily temperature and cleaning checklist.",
      "Log each reading in the food safety sheet.",
      "Alert the manager on any reading outside the safe range.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Collect the daily temperature and cleaning logs, and alert the manager at once on any out-of-range reading.",
    title: "Food safety checks",
    toolkits: [TYPEFORM, SHEETS, SLACK],
    trigger: "Twice a day, at opening and at close.",
  },
  {
    approval:
      "Waste is recorded by the kitchen; no stock count is changed by this recipe.",
    category: "restaurants",
    escalation:
      "A dish with waste above the threshold for three days running is raised to the head chef.",
    id: "restaurants-waste-and-stock-log",
    kpi: "Waste as a share of food cost, each week.",
    steps: [
      "Read each day's waste entries from the kitchen log.",
      "Summarise the top wasted items by value.",
      "Post the weekly waste summary to the kitchen channel.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Show the kitchen each week what is being wasted and what it costs, with the top causes at the top.",
    title: "Waste and stock log",
    toolkits: [SHEETS, SLACK],
    trigger: "Each Sunday, for the week's entries.",
  },
  {
    approval:
      "Each reward is approved by the manager; the offer is sent only to guests who have agreed to marketing.",
    category: "restaurants",
    escalation:
      "A guest who opts out is removed from the list at once, and the reward is not sent.",
    id: "restaurants-loyalty-rewards",
    kpi: "Repeat visits from guests who received a reward.",
    steps: [
      "Find guests who have reached the visit milestone.",
      "Email each guest their reward voucher.",
      "Log every redemption against the guest's record.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Reward regular guests when they reach a visit milestone, with a voucher sent only to those who have opted in.",
    title: "Loyalty rewards",
    toolkits: [MAILCHIMP, SQUARE, GMAIL],
    trigger: "Daily, for guests who reached a milestone.",
  },
  {
    approval:
      "Confirmations are sent by the delivery lead; a refund or change is made only by a manager.",
    category: "restaurants",
    escalation:
      "A delivery with a food or allergy complaint is passed to the manager before any refund is offered.",
    id: "restaurants-delivery-order-confirmations",
    kpi: "Delivery orders confirmed within five minutes, and delivery complaints per week.",
    steps: [
      "Read each new delivery order.",
      "Text the customer the confirmation and the estimated time.",
      "Send the customer the estimated time again when the order is dispatched.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Confirm each delivery order to the customer straight away, and give them the estimate again when it leaves.",
    title: "Delivery order confirmations",
    toolkits: [TWILIO, GMAIL],
    trigger: "As each delivery order is placed, and when it is dispatched.",
  },
  {
    approval:
      "Each payroll input is approved by the owner or manager before it goes to the payroll provider.",
    category: "restaurants",
    escalation:
      "A tip or hours figure that does not match the till or timesheet is held until it is explained.",
    id: "restaurants-payroll-inputs",
    kpi: "Payroll runs completed on time with zero corrections.",
    steps: [
      "Pull each team member's hours and tips for the fortnight.",
      "Add the deductions and check the totals against the till.",
      "Send the payroll sheet to the owner for approval.",
      "On approval, send it to Gusto and email the accountant.",
    ],
    summary:
      "Prepare each fortnight's hours and tips for payroll, checked against the till and approved before it is sent.",
    title: "Payroll inputs",
    toolkits: [GUSTO, SHEETS, GMAIL],
    trigger: "Every second Friday, for the fortnight just ended.",
  },
  {
    approval:
      "The announcement is approved by the head chef; allergen content must match the approved allergen sheet.",
    category: "restaurants",
    escalation:
      "A new dish whose allergen sheet is not yet complete is not announced.",
    id: "restaurants-menu-change-notice",
    kpi: "Guests reached by the menu change, and orders of the new items.",
    steps: [
      "Draft the menu announcement from the new menu.",
      "Send it to the head chef for approval, with the allergens checked.",
      "On approval, email the guest list and post to Instagram.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Announce each menu change to guests and on Instagram, with allergens checked against the approved sheet first.",
    title: "Menu change notice",
    toolkits: [MAILCHIMP, INSTAGRAM, GMAIL],
    trigger: "When a menu change is approved by the head chef.",
  },
  {
    approval: "Each match is checked by the owner before the supplier is paid.",
    category: "restaurants",
    escalation:
      "A delivery with no matching invoice, or an invoice with no delivery, is raised to the manager.",
    id: "restaurants-supplier-invoice-matching",
    kpi: "Supplier invoices matched to deliveries before payment.",
    steps: [
      "Read each supplier invoice and the matching delivery note.",
      "Match them by item and quantity.",
      "Flag each mismatch to the manager with the difference.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Match each supplier invoice to its delivery note, and flag every mismatch before the bill is paid.",
    title: "Supplier invoice matching",
    toolkits: [QUICKBOOKS, SHEETS, GMAIL],
    trigger: "As each supplier invoice arrives.",
  },
  {
    approval:
      "Handover notes are written by the closing shift lead; open safety or equipment issues are escalated, not just noted.",
    category: "restaurants",
    escalation:
      "A safety or equipment issue in the handover is raised to the manager on duty before the next shift.",
    id: "restaurants-shift-handover-notes",
    kpi: "Handovers completed for every shift, with issues closed on time.",
    steps: [
      "Collect the closing notes from each section.",
      "Post them to the handover channel for the next shift.",
      "Add open issues to the kitchen board with an owner.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Pass each shift's notes and open issues to the next team, with every open issue given an owner.",
    title: "Shift handover notes",
    toolkits: [SLACK, NOTION],
    trigger: "At the end of each shift.",
  },
  {
    approval:
      "Gift card balances are changed only by a manager; the summary is for the owner.",
    category: "restaurants",
    escalation:
      "A gift card with an unexplained balance change is held and the manager is asked to investigate.",
    id: "restaurants-gift-card-tracking",
    kpi: "Gift card liability, and redemption rate.",
    steps: [
      "Pull the month's gift card sales and redemptions from Square.",
      "Update the balance sheet.",
      "Email the owner the monthly total and the liability.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Track gift card sales, redemptions and the outstanding balance each month, sent to the owner.",
    title: "Gift card tracking",
    toolkits: [SQUARE, SHEETS, GMAIL],
    trigger: "On the first working day of each month.",
  },
  {
    approval:
      "The report is reviewed by the manager before it is shared with the owner.",
    category: "restaurants",
    escalation:
      "A service with turn times well above target is flagged to the manager that evening.",
    id: "restaurants-table-turnover-report",
    kpi: "Covers per service and average turn time against target.",
    steps: [
      "Pull covers and seating times for each service from the booking system.",
      "Work out the turns per service.",
      "Post the weekly report to the manager's channel.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Report each week's covers and turn times per service, so the manager can see where the room is slow.",
    title: "Table turnover report",
    toolkits: [SHEETS, SLACK],
    trigger: "Each Monday, for the previous week.",
  },
  {
    approval:
      "Each proposal is written by the events manager and approved by the owner before it is sent.",
    category: "restaurants",
    escalation:
      "A quote for a tasting or event over the agreed value is raised to the owner before it is sent.",
    id: "restaurants-catering-quote-follow-up",
    kpi: "Catering quotes accepted, and tastings booked.",
    steps: [
      "List catering quotes older than three days with no reply.",
      "Draft a follow-up with a tasting offer.",
      "Send the draft to the events manager for approval.",
      "On approval, send it and book the tasting when the client replies.",
    ],
    summary:
      "Follow up each catering quote after three days with a tasting offered, approved by the events manager.",
    title: "Catering quote follow-up",
    toolkits: [HUBSPOT, GMAIL, CALENDLY],
    trigger: "Daily, for quotes older than three days with no reply.",
  },
  {
    approval:
      "Allergen answers come only from the approved allergen sheet; anything not on it goes to the head chef.",
    category: "restaurants",
    escalation:
      "A guest with a severe allergy question is passed to the head chef by phone, not answered by email.",
    id: "restaurants-allergen-information-requests",
    kpi: "Allergen questions answered from the approved sheet within an hour.",
    steps: [
      "Read the allergen question.",
      "Send the guest the link to the approved allergen sheet.",
      "Pass anything not covered by the sheet to the head chef.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Answer every allergen question from the approved sheet only, and pass anything it does not cover to the head chef.",
    title: "Allergen information requests",
    toolkits: [GMAIL, NOTION],
    trigger: "When an allergen question is received.",
  },
  {
    approval:
      "Holiday hours are approved by the owner before they are published to the calendar and partners.",
    category: "restaurants",
    escalation:
      "A change that affects bookings already taken is raised to the manager before it goes live.",
    id: "restaurants-opening-hours-update",
    kpi: "Bookings and deliveries matching the published hours.",
    steps: [
      "Add the approved holiday hours to the calendar.",
      "Tell the booking and delivery partners the change.",
      "Post the change to the staff channel.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Publish approved holiday hours to the calendar, the booking partners and the staff, so every channel matches.",
    title: "Opening hours update",
    toolkits: [CAL, GMAIL, SLACK],
    trigger: "When holiday hours are approved by the owner.",
  },
  {
    approval:
      "Each reconciliation is checked by the manager; any gap is investigated before the cash is banked.",
    category: "restaurants",
    escalation:
      "A gap over the agreed threshold is raised to the owner the same night.",
    id: "restaurants-cash-up-reconciliation",
    kpi: "Nightly takings reconciled, and gaps explained within a day.",
    steps: [
      "Pull the day's till totals and card takings from Square.",
      "Compare them in the reconciliation sheet.",
      "Post any gap to the manager with the figures.",
      "Record the outcome, any exception, and the KPI for the owner.",
    ],
    summary:
      "Reconcile the till and card takings each night, and raise any gap with the manager the same evening.",
    title: "Cash-up reconciliation",
    toolkits: [SQUARE, SHEETS, SLACK],
    trigger: "At the end of each service.",
  },
];
