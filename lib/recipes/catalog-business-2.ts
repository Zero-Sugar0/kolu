// Business-grade versions of accounting and insurance recipes. Each keeps the id of the first-draft
// recipe it replaces, so it takes that recipe's place in the catalogue.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });
const GMAIL = app("Gmail", "gmail");
const CAL = app("Google Calendar", "googlecalendar");
const SHEETS = app("Google Sheets", "googlesheets");
const DOCS = app("Google Docs", "googledocs");
const DRIVE = app("Google Drive", "googledrive");
const HUBSPOT = app("HubSpot", "hubspot");
const DOCUSIGN = app("DocuSign", "docusign");
const SLACK = app("Slack", "slack");
const QUICKBOOKS = app("QuickBooks", "quickbooks");
const STRIPE = app("Stripe", "stripe");
const DROPBOX = app("Dropbox", "dropbox");
const HARVEST = app("Harvest", "harvest");
const GUSTO = app("Gusto", "gusto");
const ZENDESK = app("Zendesk", "zendesk");
const NOTION = app("Notion", "notion");
const TWILIO = app("Twilio", "twilio");

export const BUSINESS2_CATEGORIES: RecipeCategory[] = [
  { id: "accounting", label: "Accounting & bookkeeping" },
  { id: "insurance", label: "Insurance agencies" },
];

export const BUSINESS2_RECIPES: Recipe[] = [
  {
    approval:
      "Each receipt matched to a transaction is reviewed by the bookkeeper before it is posted to the ledger.",
    category: "accounting",
    escalation:
      "A receipt that cannot be read or matched goes to the client's missing-items list, not the ledger.",
    id: "accounting-receipt-capture",
    kpi: "Share of transactions with a receipt attached before month-end close.",
    steps: [
      "Search the client's inbox for receipts and invoices received since the last run.",
      "Save each one to the client's folder, named by date, supplier and amount.",
      "Match each receipt to a bank transaction by amount and date within three days.",
      "Create the expense entry in QuickBooks for each match, marked for review.",
      "Post a list of unmatched receipts to the bookkeeper's channel.",
    ],
    summary:
      "Pull receipts from client email into the right folder, match them to bank lines, and draft the ledger entries for review.",
    title: "Receipt capture",
    toolkits: [GMAIL, DRIVE, QUICKBOOKS],
    trigger:
      "Every weekday at 7am, and when a receipt email arrives from a known client.",
  },
  {
    approval:
      "The reminder asking a client for receipts is sent after the bookkeeper confirms the list.",
    category: "accounting",
    escalation:
      "A client with more than 20 unmatched transactions after two reminders is booked for a call.",
    id: "accounting-missing-receipts-chase",
    kpi: "Unmatched transactions cleared per client per month.",
    steps: [
      "List bank transactions over the threshold that have no matched receipt.",
      "Group them by client and check the list with the bookkeeper.",
      "Email each client the list with the date, supplier and amount.",
      "Chase after five working days, once only.",
      "Record every answer against the transaction in QuickBooks.",
    ],
    summary:
      "Ask clients for the receipts behind their unmatched transactions, grouped and chased once, with the answers recorded.",
    title: "Missing receipts chase",
    toolkits: [QUICKBOOKS, GMAIL, SHEETS],
    trigger:
      "On the 3rd working day of each month, for transactions still unmatched.",
  },
  {
    approval:
      "The close status for each client is confirmed by the senior accountant before the period is locked.",
    category: "accounting",
    escalation:
      "A client with an open item older than five days is raised to the manager at the Monday review.",
    id: "accounting-month-end-close-checklist",
    kpi: "Working days from month end to all clients closed.",
    steps: [
      "Create the close checklist for each client from the standard template.",
      "Assign each item to its owner and set the due date in the close sheet.",
      "Post the day's open items to the team channel each morning.",
      "Mark items done only when the owner has attached the evidence.",
      "Lock the period once every item is done and approved.",
    ],
    summary:
      "Run the month-end close for every client from one checklist, with owners, due dates and evidence on each item.",
    title: "Month-end close checklist",
    toolkits: [SHEETS, SLACK, CAL],
    trigger: "First working day of each month at 8am.",
  },
  {
    approval:
      "Each reminder goes out automatically. Any change to a filing date is confirmed by the accountant.",
    category: "accounting",
    escalation:
      "A deadline with no filing plan 14 days before it is due goes to the accountant the same day.",
    id: "accounting-tax-deadline-reminders",
    kpi: "Returns filed on or before the deadline.",
    steps: [
      "Read each client's filing deadlines from the compliance register.",
      "Email the client 30 days before and again 7 days before, with the items needed.",
      "Calendar the filing review with the accountant for 14 days before.",
      "Log each reply and any missing item against the filing.",
    ],
    summary:
      "Warn each client of their tax deadlines 30 and 7 days out, with the list of what they need to send.",
    title: "Tax deadline reminders",
    toolkits: [SHEETS, GMAIL, CAL],
    trigger: "Daily, for filings due within 30 days.",
  },
  {
    approval:
      "Every reminder that includes a payment link is checked against the invoice before it is sent.",
    category: "accounting",
    escalation:
      "An invoice still unpaid at 30 days is paused for a call from the account owner, not chased again by email.",
    id: "accounting-invoice-reminders",
    kpi: "Days sales outstanding, and the share of overdue invoices paid after one reminder.",
    steps: [
      "List invoices overdue by ten days or more in QuickBooks.",
      "Send a polite reminder with the invoice and the payment link.",
      "After seven more days, send a firmer reminder and copy the account owner.",
      "Record each reminder and any promise to pay on the invoice.",
    ],
    summary:
      "Chase overdue client invoices in two steps, with the payment link and a record of every promise to pay.",
    title: "Invoice reminders",
    toolkits: [QUICKBOOKS, GMAIL, STRIPE],
    trigger: "Daily, for invoices that became overdue.",
  },
  {
    approval:
      "Each proposed matching adjustment is approved by the bookkeeper before it is posted.",
    category: "accounting",
    escalation:
      "A difference over the materiality threshold is raised to the senior accountant at once.",
    id: "accounting-bank-reconciliation",
    kpi: "Unexplained difference at month end, as a share of turnover.",
    steps: [
      "Pull the bank statement lines and the ledger entries for the period.",
      "Match each bank line to a ledger entry by amount, date and reference.",
      "List the differences in the reconciliation sheet, with the likely cause.",
      "Send the differences to the bookkeeper for resolution.",
      "Mark the period reconciled once the difference is nil or explained.",
    ],
    summary:
      "Match bank lines to the ledger each period and list every difference with its likely cause for the bookkeeper.",
    title: "Bank reconciliation",
    toolkits: [QUICKBOOKS, SHEETS, GMAIL],
    trigger:
      "After each bank statement is imported, and on the last working day of the month.",
  },
  {
    approval:
      "The payroll journal is reviewed and approved by the accountant before it is posted.",
    category: "accounting",
    escalation:
      "A pay run with a total change over 10% from last month is held for review.",
    id: "accounting-payroll-journal",
    kpi: "Payroll postings matched to the pay run with zero differences.",
    steps: [
      "Pull the totals for the pay run from Gusto: gross, tax, pension and net.",
      "Create the journal entries for wages, tax liabilities and pension.",
      "Check the journal totals equal the pay run totals.",
      "Send the journal to the accountant for approval.",
      "Post the approved journal to QuickBooks.",
    ],
    summary:
      "Turn each pay run into balanced journal entries, checked against the pay run before the accountant approves them.",
    title: "Payroll journal",
    toolkits: [GUSTO, QUICKBOOKS, SHEETS, GMAIL],
    trigger: "On the day after each pay run is approved in Gusto.",
  },
  {
    approval:
      "Engagement letters are approved by the partner before they are sent for signature.",
    category: "accounting",
    escalation:
      "A client with no signed engagement letter 14 days after onboarding is paused for the partner.",
    id: "accounting-client-onboarding-pack",
    kpi: "Engagement letters signed within 14 days of onboarding.",
    steps: [
      "Create the client record and workspace from the onboarding template.",
      "Send the engagement letter for the partner's approval.",
      "On approval, send it through DocuSign for the client's signature.",
      "Email the client the onboarding checklist with their document list.",
      "Chase the signature after seven days and log each step.",
    ],
    summary:
      "Onboard a new client with a signed engagement letter, a workspace and a clear document list.",
    title: "Client onboarding pack",
    toolkits: [DOCUSIGN, GMAIL, NOTION],
    trigger: "When a new client is marked 'won' in the pipeline.",
  },
  {
    approval:
      "The VAT summary is reviewed by a second person before it is sent to the client.",
    category: "accounting",
    escalation:
      "A period with a VAT figure that does not reconcile to the ledger is held and the bookkeeper is told.",
    id: "accounting-vat-return-prep",
    kpi: "VAT returns submitted on time with no late adjustments.",
    steps: [
      "Pull the period's sales and purchases from QuickBooks.",
      "Apply the VAT rates to each line and total the output and input tax.",
      "Fill the VAT summary sheet and check it reconciles to the ledger.",
      "Send the summary and the workings to the reviewer.",
    ],
    summary:
      "Prepare each client's VAT return workings from the ledger, reconciled and reviewed before filing.",
    title: "VAT return prep",
    toolkits: [QUICKBOOKS, SHEETS, GMAIL],
    trigger: "Ten working days before each VAT deadline.",
  },
  {
    approval:
      "Expense claims above the approval limit go to the budget owner before they are posted.",
    category: "accounting",
    escalation:
      "A claim with no receipt, or one over the limit with no pre-approval, is returned to the claimant.",
    id: "accounting-expense-approvals",
    kpi: "Expense claims paid within five working days.",
    steps: [
      "Read each expense claim and its receipt from the submission channel.",
      "Check the claim against the expense policy and the budget.",
      "Send claims above the limit to the budget owner for approval.",
      "Post approved claims to QuickBooks and notify the claimant.",
    ],
    summary:
      "Check each expense claim against policy and budget, route the large ones for approval, and post the rest.",
    title: "Expense approvals",
    toolkits: [SLACK, QUICKBOOKS, GMAIL],
    trigger: "As each claim is submitted.",
  },
  {
    approval:
      "Each request for source documents goes to the client from the engagement lead's account.",
    category: "accounting",
    escalation:
      "A document missing after two requests is listed for the engagement lead to call the client.",
    id: "accounting-client-document-requests",
    kpi: "Documents received by the agreed year-end date.",
    steps: [
      "List the source documents each client still owes for the year.",
      "Email each client the list with the deadline for each item.",
      "Log each document as it arrives in the client's year-end folder.",
      "Send one reminder five working days before the deadline.",
    ],
    summary:
      "Request each client's missing year-end documents with a deadline, and log every one as it arrives.",
    title: "Client document requests",
    toolkits: [GMAIL, DROPBOX, SHEETS],
    trigger:
      "Weekly from the start of year-end work until the client's file is complete.",
  },
  {
    approval:
      "Each match of a payment to an invoice is reviewed before the invoice is marked paid.",
    category: "accounting",
    escalation:
      "A payment that cannot be matched to one invoice is held in suspense and the client is asked to confirm.",
    id: "accounting-payment-matching",
    kpi: "Payments matched to invoices within one working day.",
    steps: [
      "Read each new payment from Stripe and the bank.",
      "Match it to the open invoice by amount and reference.",
      "Mark the invoice paid in QuickBooks once the match is confirmed.",
      "Email the client the payment receipt.",
    ],
    summary:
      "Match each incoming payment to its invoice, mark it paid, and send the client a receipt.",
    title: "Payment matching",
    toolkits: [STRIPE, QUICKBOOKS, GMAIL],
    trigger: "As each payment arrives.",
  },
  {
    approval:
      "Each addition to the register is confirmed by the accountant before it is capitalised.",
    category: "accounting",
    escalation:
      "A purchase with no invoice on file is not added until the invoice is found.",
    id: "accounting-fixed-asset-register",
    kpi: "Purchases above the threshold that are capitalised correctly and on time.",
    steps: [
      "Read purchase invoices above the capitalisation threshold.",
      "Add each asset to the register with its cost, date and useful life.",
      "Send the new additions to the accountant for confirmation.",
      "Create the depreciation schedule once confirmed.",
    ],
    summary:
      "Add capital purchases to each client's asset register with cost, date and life, confirmed before depreciation starts.",
    title: "Fixed asset register",
    toolkits: [SHEETS, GMAIL, QUICKBOOKS],
    trigger: "Weekly, for purchase invoices received in the week.",
  },
  {
    approval:
      "The renewal letter is approved by the partner before it goes to the client.",
    category: "accounting",
    escalation:
      "An engagement with no reply 14 days before expiry is booked for a partner call.",
    id: "accounting-engagement-renewal",
    kpi: "Engagements renewed before they expire.",
    steps: [
      "List engagements expiring within 60 days.",
      "Draft the renewal letter with the proposed scope and fee.",
      "Send the letter to the partner for approval.",
      "On approval, send it for signature and book the review call.",
    ],
    summary:
      "Renew each client's engagement before it expires, with a proposed scope and fee the partner has approved.",
    title: "Engagement renewal",
    toolkits: [SHEETS, DOCUSIGN, CAL],
    trigger: "Daily, for engagements expiring within 60 days.",
  },
  {
    approval:
      "Each credit note is approved by the accountant before it is issued.",
    category: "accounting",
    escalation: "A credit note over the approval limit goes to the partner.",
    id: "accounting-credit-note-approvals",
    kpi: "Credit notes approved within two working days.",
    steps: [
      "Read the credit note request with the reason and the original invoice.",
      "Post the request to the accountant's approval channel.",
      "Issue the credit note in QuickBooks once approved.",
      "Email the client the credit note.",
    ],
    summary:
      "Route every credit note through approval before it is issued, with the reason recorded.",
    title: "Credit note approvals",
    toolkits: [QUICKBOOKS, SLACK, GMAIL],
    trigger: "As each credit note is requested.",
  },
  {
    approval:
      "Each difference found is confirmed by the bookkeeper before a query is sent to a supplier.",
    category: "accounting",
    escalation:
      "A difference over the threshold is raised to the accountant before the supplier is contacted.",
    id: "accounting-supplier-statement-reconciliation",
    kpi: "Supplier balances agreed without a query, at month end.",
    steps: [
      "Read each supplier's statement from the inbox.",
      "Compare each invoice and payment on the statement with the ledger.",
      "List every difference with the invoice number and the amounts.",
      "After confirmation, email the supplier the differences to resolve.",
    ],
    summary:
      "Compare supplier statements with the ledger each month and query each difference once, with the evidence.",
    title: "Supplier statement reconciliation",
    toolkits: [GMAIL, QUICKBOOKS, SHEETS],
    trigger: "On receipt of each supplier statement.",
  },
  {
    approval:
      "Each document pack is checked by the engagement lead before it is shared with the client.",
    category: "accounting",
    escalation:
      "A client with a missing item in the pack is listed for the engagement lead.",
    id: "accounting-tax-document-pack",
    kpi: "Packs complete and shared before the filing date.",
    steps: [
      "Collect each client's documents from their year-end folder.",
      "Check the pack against the list of required documents.",
      "Index the pack and share the link with the engagement lead.",
      "Email the client the pack link after the lead's approval.",
    ],
    summary:
      "Assemble and index each client's year-end documents for the filing, checked against the required list.",
    title: "Tax document pack",
    toolkits: [DRIVE, GMAIL, SHEETS],
    trigger: "When a client's year-end document list is marked complete.",
  },
  {
    approval:
      "The reminder that shows instalment amounts is checked against the plan before it is sent.",
    category: "accounting",
    escalation:
      "An instalment unpaid after its due date is paused and the account owner calls the client.",
    id: "accounting-payment-plan-reminders",
    kpi: "Instalments paid on the due date.",
    steps: [
      "List instalments due in three days from the payment plans.",
      "Email each client the amount and the payment link.",
      "Log each payment as it arrives.",
      "Flag any instalment unpaid on its due date to the account owner.",
    ],
    summary:
      "Remind clients of each payment-plan instalment three days ahead, and flag the ones that are missed.",
    title: "Payment plan reminders",
    toolkits: [STRIPE, GMAIL, SHEETS],
    trigger: "Daily, for instalments due in three days.",
  },
  {
    approval:
      "The dashboard is reviewed by the managing partner before it is posted to the wider team.",
    category: "accounting",
    escalation:
      "A metric falling more than 15% week on week is flagged to the managing partner the same day.",
    id: "accounting-practice-kpi-dashboard",
    kpi: "Weekly reporting completed on time, with every metric current.",
    steps: [
      "Pull billable hours from Harvest for the week.",
      "Pull debtor days from QuickBooks and new clients from the pipeline.",
      "Update the dashboard sheet and compare with the last four weeks.",
      "Post the summary to the partners' channel after review.",
    ],
    summary:
      "Give the partners a weekly view of billable hours, debtor days and new clients, against recent weeks.",
    title: "Practice KPI dashboard",
    toolkits: [HARVEST, QUICKBOOKS, SHEETS, SLACK],
    trigger: "Every Monday at 9am.",
  },
  {
    approval:
      "Approved timesheets are locked by the manager; reminders are sent automatically.",
    category: "accounting",
    escalation:
      "A staff member with no timesheet by Wednesday is raised to their manager.",
    id: "accounting-timesheet-approvals",
    kpi: "Timesheets submitted and approved by the Friday deadline.",
    steps: [
      "List staff with no submitted timesheet for the week.",
      "Send each a reminder with the deadline.",
      "Approve the completed timesheets in Harvest.",
      "Report the outstanding names to their managers on Thursday.",
    ],
    summary:
      "Chase missing timesheets before the deadline, then approve the completed week for billing.",
    title: "Timesheet approvals",
    toolkits: [HARVEST, GMAIL, SLACK],
    trigger: "Every Wednesday at 3pm.",
  },
  {
    approval:
      "Each renewal letter is reviewed by the adviser before it goes to the client, and any change in premium needs the client's agreement.",
    category: "insurance",
    escalation:
      "A client who has not replied 14 days before renewal is booked for an adviser call.",
    id: "insurance-renewal-reminders",
    kpi: "Policies renewed before their renewal date, and clients who move to a better cover.",
    steps: [
      "Read every policy renewing in the next 60 days from the policy book.",
      "Draft the renewal letter with last year's premium and the proposed cover.",
      "Send the draft to the adviser for review.",
      "On approval, email the client the options and book the review call.",
      "Record each reply and the chosen option against the policy.",
    ],
    summary:
      "Send every client a renewal review 60 days before their policy ends, with last year's premium and the options.",
    title: "Renewal reminders",
    toolkits: [SHEETS, GMAIL, CAL],
    trigger: "Daily, for policies renewing within 60 days.",
  },
  {
    approval:
      "Every quote follow-up is written from the adviser's account and reviewed before it is sent.",
    category: "insurance",
    escalation:
      "A quote the client has seen twice without a decision goes to the adviser for a call.",
    id: "insurance-quote-follow-up",
    kpi: "Quotes converted to bound policies within 14 days.",
    steps: [
      "List quotes sent more than three days ago with no decision recorded.",
      "Draft a follow-up that restates the cover and the premium.",
      "Send it to the adviser for approval.",
      "On approval, send it and record the date in HubSpot.",
    ],
    summary:
      "Follow up each open quote after three days with the cover and premium restated, approved by the adviser.",
    title: "Quote follow-up",
    toolkits: [HUBSPOT, GMAIL],
    trigger: "Daily, for quotes that are three days old without a decision.",
  },
  {
    approval:
      "Each claim update is written in plain language and checked by the claims handler before it is sent.",
    category: "insurance",
    escalation:
      "A claim with no insurer update for 10 working days is raised to the claims manager.",
    id: "insurance-claim-status-updates",
    kpi: "Claimants who receive an update within two working days of each insurer change.",
    steps: [
      "Read the insurer's latest update on each open claim.",
      "Turn it into a plain-language summary of what happens next.",
      "Send the summary to the claims handler for checking.",
      "On approval, email the claimant the update and the next step.",
      "Log the update against the claim.",
    ],
    summary:
      "Keep each claimant informed in plain language every time the insurer's position changes.",
    title: "Claim status updates",
    toolkits: [GMAIL, SLACK, SHEETS],
    trigger: "When an insurer update is received for an open claim.",
  },
  {
    approval:
      "Each document request is sent from the adviser's account and reviewed against the case first.",
    category: "insurance",
    escalation:
      "A client who has not returned a signed proposal within seven days is called by the adviser.",
    id: "insurance-document-collection",
    kpi: "Signed proposals and ID returned within seven days of request.",
    steps: [
      "Send the proposal for the client's signature through DocuSign.",
      "Request any missing identity or supporting documents by email.",
      "File each returned document in the client's folder.",
      "Chase once after three days, then flag to the adviser.",
    ],
    summary:
      "Collect the signed proposal and identity documents each new client needs, and file them as they arrive.",
    title: "Document collection",
    toolkits: [DOCUSIGN, DRIVE, GMAIL],
    trigger: "When a quote is accepted and the client moves to binding.",
  },
  {
    approval:
      "Each schedule is checked against the bound terms by the adviser before it is sent.",
    category: "insurance",
    escalation:
      "A policy bound without a matching schedule is held and the underwriter is asked to supply it.",
    id: "insurance-policy-schedule-delivery",
    kpi: "Schedules delivered to clients within one working day of binding.",
    steps: [
      "Read the bound policy and its schedule from the underwriting system.",
      "Check the cover, sums insured and dates against the quote.",
      "Send the schedule to the adviser for checking.",
      "On approval, email the schedule and cover notes to the client and file a copy.",
    ],
    summary:
      "Send each client their policy schedule and cover notes as soon as the policy is bound, checked against the quote.",
    title: "Policy schedule delivery",
    toolkits: [GMAIL, DRIVE, SHEETS],
    trigger: "When a policy is marked bound.",
  },
  {
    approval:
      "Each new lead is assigned by the sales lead; the first reply is reviewed before it is sent.",
    category: "insurance",
    escalation:
      "A lead with no contact details, or one asking for cover we do not offer, is returned to the sales lead.",
    id: "insurance-lead-intake",
    kpi: "Leads contacted within one hour of arrival.",
    steps: [
      "Read the new quote form or enquiry and create the lead in HubSpot.",
      "Score the lead on the product sought and the urgency.",
      "Assign it to the adviser who covers that product and area.",
      "Send the lead a first reply, approved by the sales lead.",
      "Book the first call in the adviser's calendar.",
    ],
    summary:
      "Take every new enquiry, assign it to the right adviser, and send a first reply within the hour.",
    title: "Lead intake",
    toolkits: [HUBSPOT, GMAIL, CAL],
    trigger: "As each enquiry or quote form arrives.",
  },
  {
    approval:
      "The reconciliation is reviewed by the finance lead before the commission is claimed or paid out.",
    category: "insurance",
    escalation:
      "A commission line with no matching policy is listed for the finance lead to investigate.",
    id: "insurance-commission-reconciliation",
    kpi: "Commission lines matched to policies, and value of unmatched lines.",
    steps: [
      "Read the insurer's commission statement for the period.",
      "Match each line to the policy it relates to.",
      "List any unmatched lines and the amount involved.",
      "Send the reconciliation to the finance lead for review.",
    ],
    summary:
      "Match each insurer commission line to its policy, and list the lines that do not match for the finance lead.",
    title: "Commission reconciliation",
    toolkits: [SHEETS, QUICKBOOKS, GMAIL],
    trigger: "On receipt of each insurer commission statement.",
  },
  {
    approval:
      "Any premium change over the threshold is explained to the client by the adviser, not by automatic email.",
    category: "insurance",
    escalation:
      "A client whose premium rises more than 25% is called by the adviser the same week.",
    id: "insurance-renewal-premium-changes",
    kpi: "Clients who keep their policy after a premium rise.",
    steps: [
      "Read each renewal premium and compare it with last year's.",
      "List the renewals with a change above the threshold.",
      "Draft the explanation for each, with the reason for the change.",
      "Send the list to the adviser to contact each client.",
    ],
    summary:
      "Find the renewals with a large premium change early, and give each client the reason before they hear it elsewhere.",
    title: "Renewal premium changes",
    toolkits: [SHEETS, GMAIL, SLACK],
    trigger: "When renewal premiums are released by the insurer.",
  },
  {
    approval:
      "Each adviser's diary is shared with the team as it stands; changes are made only by the adviser.",
    category: "insurance",
    escalation:
      "A double-booked appointment is raised to the office manager at once.",
    id: "insurance-adviser-diary",
    kpi: "Appointments held as booked, with no clashes.",
    steps: [
      "Read each adviser's appointments for the day from their calendar.",
      "Flag any double booking or missing prepared file.",
      "Post the day's list to the team channel by 8:30am.",
      "Note any change made during the day against the appointment.",
    ],
    summary:
      "Share every adviser's appointments for the day with the team, and flag double bookings before they happen.",
    title: "Adviser diary",
    toolkits: [CAL, SLACK],
    trigger: "Every weekday at 8am.",
  },
  {
    approval:
      "Each review invitation goes out from the adviser's account after they have confirmed the client is due.",
    category: "insurance",
    escalation:
      "A client with a complaint open is removed from the review list until it is resolved.",
    id: "insurance-compliance-reviews",
    kpi: "Clients reviewed within their required review period.",
    steps: [
      "List clients whose suitability review is due within 30 days.",
      "Book each review slot in the adviser's calendar.",
      "Email the client the pre-review questionnaire.",
      "Record the questionnaire responses on the client file.",
    ],
    summary:
      "Schedule each client's suitability review on time, with the pre-review questionnaire sent in advance.",
    title: "Compliance reviews",
    toolkits: [CAL, GMAIL, DRIVE],
    trigger: "Weekly, for reviews due within 30 days.",
  },
  {
    approval:
      "The checklist is reviewed by the claims handler before it is sent to the claimant.",
    category: "insurance",
    escalation:
      "A claimant who cannot supply a required document is referred to the claims handler.",
    id: "insurance-claims-document-checklist",
    kpi: "Claims with a complete document set within 10 working days.",
    steps: [
      "Read the new claim notification and the claim type.",
      "Build the document checklist for that claim type.",
      "Send the checklist to the claimant with a return date.",
      "File each document as it arrives and tick it off.",
    ],
    summary:
      "Tell each claimant exactly which documents their claim needs, and track each one as it comes in.",
    title: "Claims document checklist",
    toolkits: [GMAIL, DRIVE, SHEETS],
    trigger: "When a new claim notification is received.",
  },
  {
    approval:
      "Review requests are sent only after the adviser has confirmed the client is satisfied.",
    category: "insurance",
    escalation:
      "A client who raises a concern is removed from the review request and called by the adviser.",
    id: "insurance-client-review-requests",
    kpi: "Public reviews received per renewed client.",
    steps: [
      "Find clients who renewed in the last 14 days.",
      "Check the adviser has not flagged them as dissatisfied.",
      "Send each client the review link.",
      "Log requests sent and any reply.",
    ],
    summary:
      "Ask satisfied clients for a public review after they renew, and keep any concern out of the public request.",
    title: "Client review requests",
    toolkits: [GMAIL, HUBSPOT, SHEETS],
    trigger: "Weekly, for clients who renewed in the last 14 days.",
  },
  {
    approval:
      "Each update to a referral partner is sent by the partner manager after review.",
    category: "insurance",
    escalation:
      "A referred lead that has gone quiet for 30 days is returned to the partner with the reason.",
    id: "insurance-referral-partner-updates",
    kpi: "Referred leads converted, and partner satisfaction at review.",
    steps: [
      "Pull the status of every lead each partner referred.",
      "Summarise each partner's leads: contacted, quoted, bound, or closed.",
      "Send the partner manager the summaries for approval.",
      "On approval, email each partner their update.",
    ],
    summary:
      "Keep each referral partner up to date on the leads they sent, with status and outcome.",
    title: "Referral partner updates",
    toolkits: [HUBSPOT, GMAIL, SHEETS],
    trigger: "Monthly, for each referral partner.",
  },
  {
    approval:
      "Every endorsement is signed by the client through DocuSign before the policy record changes.",
    category: "insurance",
    escalation:
      "A change that alters the premium or cover without a signed request is not made, and the adviser is told.",
    id: "insurance-policy-amendments",
    kpi: "Mid-term changes completed within five working days of request.",
    steps: [
      "Read the client's change request and the current policy terms.",
      "Draft the endorsement with the new premium and cover.",
      "Send the endorsement to the client for signature through DocuSign.",
      "On signature, update the policy record and send the revised schedule.",
    ],
    summary:
      "Process each mid-term change as a signed endorsement, then update the policy and send the new schedule.",
    title: "Policy amendments",
    toolkits: [DOCUSIGN, SHEETS, GMAIL],
    trigger: "When a client requests a change to a live policy.",
  },
  {
    approval:
      "The comparison is checked by the adviser before it goes to the client, and the adviser chooses the recommendation.",
    category: "insurance",
    escalation:
      "A quote with a missing excess or exclusion is marked incomplete and not compared.",
    id: "insurance-quote-comparison-sheet",
    kpi: "Client decisions made on the first comparison.",
    steps: [
      "Collect each insurer's quote for the same cover.",
      "Enter premium, excess, sums insured and key exclusions in the comparison sheet.",
      "Check each quote is for like-for-like cover.",
      "Send the comparison to the adviser for review.",
      "On approval, email the client the comparison with the adviser's notes.",
    ],
    summary:
      "Compare insurer quotes side by side for like-for-like cover, and send the client the adviser's reviewed comparison.",
    title: "Quote comparison sheet",
    toolkits: [SHEETS, GMAIL, DOCS],
    trigger: "When two or more quotes for the same cover are received.",
  },
  {
    approval:
      "Each complaint response is reviewed by the compliance lead before the client receives it.",
    category: "insurance",
    escalation:
      "A complaint not acknowledged within two working days is escalated to the compliance lead at once.",
    id: "insurance-complaint-handling",
    kpi: "Complaints acknowledged within two working days and resolved within the regulatory timescale.",
    steps: [
      "Create a complaint record from the client's email.",
      "Send the client an acknowledgement within two working days.",
      "Assign the complaint to the adviser and the compliance lead.",
      "Track the complaint to resolution and log the outcome.",
    ],
    summary:
      "Log every complaint, acknowledge it within two working days, and track it to a documented resolution.",
    title: "Complaint handling",
    toolkits: [ZENDESK, GMAIL, SLACK],
    trigger: "As each complaint is received.",
  },
  {
    approval:
      "Renewal texts are sent automatically, and the adviser checks any client who asks to change cover.",
    category: "insurance",
    escalation:
      "A motor client with a claim in the last 12 months is contacted by the adviser, not by text.",
    id: "insurance-motor-renewal-prompts",
    kpi: "Motor renewals completed before the expiry date.",
    steps: [
      "List motor policies renewing in 30 days.",
      "Text each client the renewal link and the date.",
      "Log each reply and any request to change cover.",
      "Pass change requests to the adviser the same day.",
    ],
    summary:
      "Text motor clients their renewal link 30 days before expiry, and pass any change request to an adviser.",
    title: "Motor renewal prompts",
    toolkits: [TWILIO, GMAIL, SHEETS],
    trigger: "Daily, for motor policies renewing within 30 days.",
  },
  {
    approval:
      "Each business-policy review is sent by the adviser; the answers are checked before they are filed.",
    category: "insurance",
    escalation:
      "A business whose answers have changed materially is flagged to the adviser before renewal.",
    id: "insurance-business-continuity-check",
    kpi: "Business clients with current details on file at renewal.",
    steps: [
      "List business clients due an annual details check.",
      "Email each the continuity questionnaire.",
      "Log the answers on the client file.",
      "Flag any material change to the adviser.",
    ],
    summary:
      "Check each business client's details are current once a year, and flag material changes to the adviser.",
    title: "Business continuity check",
    toolkits: [GMAIL, SHEETS, HUBSPOT],
    trigger: "Yearly, for each business client, 60 days before renewal.",
  },
  {
    approval:
      "Each question is answered by the adviser who owns the case, not by the team.",
    category: "insurance",
    escalation:
      "A question unanswered after two working days is raised to the underwriting manager.",
    id: "insurance-underwriter-questions",
    kpi: "Underwriter questions answered within two working days.",
    steps: [
      "Read the underwriter's question from the email.",
      "Find the case and the adviser who owns it.",
      "Send the question to the adviser with the file link.",
      "Chase after two working days and log the reply.",
    ],
    summary:
      "Route each underwriter question to the adviser who owns the case, and chase it until it is answered.",
    title: "Underwriter questions",
    toolkits: [GMAIL, SLACK, SHEETS],
    trigger: "When an underwriter question is received.",
  },
  {
    approval:
      "The needs questionnaire is sent from the adviser's account and reviewed before the client is contacted again.",
    category: "insurance",
    escalation:
      "A client who flags a gap in cover is passed to the adviser the same day.",
    id: "insurance-survey-of-client-needs",
    kpi: "Clients whose answers lead to a cover review.",
    steps: [
      "Send the needs survey to each new client after binding.",
      "Log the answers on the client record.",
      "Flag any gap in cover to the adviser.",
      "Send the client a summary of what was recorded, for their confirmation.",
    ],
    summary:
      "Ask each new client a short needs survey after binding, and flag any gaps in cover to the adviser.",
    title: "Survey of client needs",
    toolkits: [HUBSPOT, GMAIL, SHEETS],
    trigger: "Three days after a policy is bound.",
  },
];
