import type { TemplateAccentId } from "@/lib/agents/template-style";

export type UseCaseHour = {
  text: string;
  time: string;
};

export type UseCase = {
  accent: TemplateAccentId;
  apps: string[];
  approval: string[];
  day: UseCaseHour[];
  handles: string[];
  image: string;
  imageAlt: string;
  name: string;
  phoneNote: boolean;
  slug: string;
  summary: string;
  tracks: string[];
};

export const RECIPE_COUNT = 738;

export const USE_CASES: UseCase[] = [
  {
    accent: "amber",
    approval: [
      "Reads, drafts, tasks, memory, and documents run freely.",
      "Quote follow-ups, review requests, and other outbound email follow the approval mode.",
      "Outbound calls and meeting joins follow the approval mode.",
      "Invoices, payments, and deletions wait in Always ask. Approve for me still asks on money and deletion.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "QuickBooks",
      "Google Sheets",
      "Jobber, Housecall Pro, or ServiceTitan if you use one",
    ],
    day: [
      {
        text: "The voice agent answers after-hours calls, takes the caller's name, address, problem, and callback number, and creates a task. A no-heat call is marked urgent and the owner is told.",
        time: "Overnight",
      },
      {
        text: "Morning check-in: overdue tasks, approvals waiting, today's calendar, and urgent overnight calls. Yed messages the owner only if something needs them.",
        time: "06:45",
      },
      {
        text: "Inbox triage: new enquiries become tasks with a due time. Replies are drafted.",
        time: "08:00",
      },
      {
        text: "Quote follow-ups: open quotes with no answer get a drafted follow-up. The construction-quote-follow-up recipe can run this on weekdays.",
        time: "09:00",
      },
      {
        text: "Outbound calls the owner approved: confirm tomorrow's maintenance visits, or chase a supplier for a part.",
        time: "13:00",
      },
      {
        text: "Job close-out: completed jobs can become invoice drafts in QuickBooks. Review requests are drafted.",
        time: "16:30",
      },
      {
        text: "Evening wrap: what was done, what is open, and tomorrow's first jobs, from the business report.",
        time: "17:30",
      },
    ],
    handles: [
      "Inbound calls on a US or Canada Yed number: messages, transfers, tasks, and callbacks. The voice agent cannot book a calendar slot during the call.",
      "Meetings join only when the owner asks, then the follow-up pipeline stores commitments and drafts a recap.",
      "A mission can track maintenance-contract renewals in daily cycles.",
      "Recipes such as construction-quote-follow-up, trade-invoice-chase, and trade-review-requests.",
    ],
    image: "/use-cases/hvac.jpg",
    imageAlt: "An HVAC van, tools, and an outdoor unit beside a house.",
    name: "HVAC company",
    phoneNote: true,
    slug: "hvac",
    summary:
      "After-hours calls become tasks, quotes get a follow-up, and the owner is pinged only for decisions.",
    tracks: [
      "Every enquiry as a task with a due date",
      "Quotes waiting on a reply, as a plan or follow-up task",
      "Promises made on calls, in follow-ups",
      "Unpaid jobs in QuickBooks, checked by trade-invoice-chase",
      "Service area and emergency rules in the knowledge base",
    ],
  },
  {
    accent: "sky",
    approval: [
      "Reads, drafts, tasks, and calendar holds run freely.",
      "Appointment reminders and recall messages follow the approval mode.",
      "Yed is not a clinical system. Clinical decisions stay with the clinicians.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "The practice sheet or CRM",
      "QuickBooks",
      "Typeform for intake forms",
    ],
    day: [
      {
        text: "The voice agent answers calls, takes messages and callback requests, and flags urgent dental pain as an urgent task.",
        time: "Overnight",
      },
      {
        text: "Opening check-in: today's appointments, cancellations, and unconfirmed bookings.",
        time: "07:30",
      },
      {
        text: "Appointment reminders for tomorrow are drafted. healthcare-appointment-reminders can run daily.",
        time: "08:00",
      },
      {
        text: "Cancellations: freed slots can be offered to a waiting list, drafted for approval.",
        time: "10:00",
      },
      {
        text: "Hygiene recalls: patients due for a cleaning get a drafted reminder. dental-hygiene-recall can run weekly.",
        time: "11:30",
      },
      {
        text: "Evening wrap: no-shows, tomorrow's gaps, and unpaid balances.",
        time: "18:00",
      },
    ],
    handles: [
      "A US or Canada phone line takes messages, transfers, and callbacks. It cannot book the appointment during the call.",
      "Meetings for a supplier or lab review join when the owner asks.",
      "A mission can work next week's open slots in daily cycles.",
      "Recipes such as dental-hygiene-recall, dental-insurance-claim-status, and dental-lab-case-tracking.",
    ],
    image: "/use-cases/dental.jpg",
    imageAlt:
      "A dental reception desk with a schedule screen and a treatment room beyond.",
    name: "Multi-location dental practice",
    phoneNote: true,
    slug: "dental-practice",
    summary:
      "Calls, recalls, and lab cases stay on a clock, and patient records stay in the practice's own system.",
    tracks: [
      "New-patient intake as tasks",
      "Open slots and waiting-list offers",
      "Recall dates and unaccepted treatment plans",
      "Hours, insurance, and cancellation policy in the knowledge base",
    ],
  },
  {
    accent: "violet",
    approval: [
      "Research, drafts, tasks, and meeting notes run freely.",
      "Client recaps and outreach follow the approval mode.",
      "Meeting joins wait unless the mode allows them.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "Slack as a connected app",
      "Asana or Monday",
      "HubSpot or Pipedrive",
      "Harvest",
      "QuickBooks",
    ],
    day: [
      {
        text: "Morning brief: client emails overnight, deliverables due this week, and meetings today.",
        time: "07:30",
      },
      {
        text: "Join the client status call when the owner asks. The bot can talk, read chat, and create tasks.",
        time: "09:30",
      },
      {
        text: "After the call, follow-up creates tasks, can start a tracking mission, and drafts a recap.",
        time: "10:30",
      },
      {
        text: "Client approval reminders for work waiting on sign-off. agencies-client-approval-reminders can run on weekdays.",
        time: "11:30",
      },
      {
        text: "Evening wrap: deliverables at risk, client replies owed, and pipeline changes.",
        time: "18:00",
      },
    ],
    handles: [
      "Meetings are the main conversation. The owner pastes the link and asks Yed to join.",
      "A mission can prepare retainer renewals over several cycles.",
      "Autopilot can find and score prospects, with outreach following the approval mode.",
      "Recipes such as agencies-client-approval-reminders, pipeline-review, and agencies-retainer-invoicing.",
    ],
    image: "/use-cases/agency.jpg",
    imageAlt:
      "An agency team standing at a whiteboard of blank campaign boards.",
    name: "B2B marketing agency",
    phoneNote: false,
    slug: "marketing-agency",
    summary:
      "Client calls become tasks and recaps, and retainers stay visible until they renew.",
    tracks: [
      "Deliverables and client approvals as tasks",
      "Open commitments from the last meeting with that contact",
      "Pipeline records in the connected CRM",
      "Retainer end dates as calendar reminders",
    ],
  },
  {
    accent: "emerald",
    approval: [
      "Listing research, drafts, and viewing tasks run freely.",
      "Buyer and seller emails follow the approval mode.",
      "Outbound calls follow the approval mode.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "A CRM or Google Sheets",
      "DocuSign if you use it",
    ],
    day: [
      {
        text: "New buyer and seller enquiries become tasks. Viewing reminders are drafted.",
        time: "08:00",
      },
      {
        text: "real-estate-viewing-reminders can confirm today's visits.",
        time: "10:00",
      },
      {
        text: "Offer tracking: open offers become a plan, and the owner is asked before any outbound update.",
        time: "13:00",
      },
      {
        text: "Seller updates are drafted from the week's viewings.",
        time: "16:00",
      },
      {
        text: "Evening wrap of open leads, tomorrow's viewings, and unanswered offers.",
        time: "18:00",
      },
    ],
    handles: [
      "Calls on a US or Canada number take messages and create tasks.",
      "A meeting with a buyer or seller joins when the owner asks.",
      "A mission can chase a closing checklist across several days.",
      "Recipes such as real-estate-viewing-reminders, real-estate-offer-tracking, and real-estate-seller-update-emails.",
    ],
    image: "/use-cases/real-estate.jpg",
    imageAlt: "House keys on a porch railing beside a blank yard sign.",
    name: "Real estate agency",
    phoneNote: true,
    slug: "real-estate",
    summary:
      "Enquiries, viewings, and offers stay on the calendar, and sellers hear back without a chase from the owner.",
    tracks: [
      "Each lead as a task with the next viewing",
      "Open offers as a plan",
      "Promises from calls in follow-ups",
      "Listing facts in the knowledge base",
    ],
  },
  {
    accent: "slate",
    approval: [
      "Research, drafts, and matter tasks run freely.",
      "Client email and any public post follow the approval mode.",
      "Contracts and legal wording stay on the critical blocklist in Approve for me.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "A matter list in Sheets or a practice app",
      "DocuSign if you use it",
    ],
    day: [
      {
        text: "New enquiries become tasks. Conflict-check notes stay in the firm's own records.",
        time: "08:00",
      },
      {
        text: "contract-review can prepare a first-pass summary for the lawyer. It does not sign anything.",
        time: "10:00",
      },
      {
        text: "nda-tracker lists agreements waiting on a signature.",
        time: "13:00",
      },
      {
        text: "Client updates are drafted. Sending follows the approval mode.",
        time: "16:00",
      },
      {
        text: "Evening wrap of deadlines, unanswered client mail, and tomorrow's meetings.",
        time: "18:00",
      },
    ],
    handles: [
      "Calls take messages and create tasks. Phone numbers are US and Canada only.",
      "A client meeting joins when the owner asks, then follow-up stores commitments.",
      "A mission can track a filing deadline across cycles.",
      "Recipes such as contract-review, nda-tracker, and vendor-contract-renewals.",
    ],
    image: "/use-cases/law.jpg",
    imageAlt: "Law office shelves and a closed case file on a desk.",
    name: "Law firm",
    phoneNote: true,
    slug: "law-firm",
    summary:
      "Intake, deadlines, and client updates stay tracked, and nothing is signed or sent without the firm's approval mode.",
    tracks: [
      "Each enquiry as a task",
      "Open contract and NDA items",
      "Hearing and filing dates on the calendar",
      "Firm policies in the knowledge base",
    ],
  },
  {
    accent: "orange",
    approval: [
      "Order research, drafts, and stock tasks run freely.",
      "Customer emails, review requests, and refunds follow the approval mode. Refunds are payments.",
    ],
    apps: [
      "Gmail or Outlook",
      "Shopify or another store app if connected",
      "Google Sheets",
      "QuickBooks",
    ],
    day: [
      {
        text: "Overnight orders and customer mail become tasks. retail-customer-service-enquiries can sort them.",
        time: "08:00",
      },
      {
        text: "Low-stock alerts from retail-low-stock-alerts. Reorders are drafted.",
        time: "10:00",
      },
      {
        text: "Abandoned-cart notes are drafted. Sending follows the approval mode.",
        time: "13:00",
      },
      {
        text: "Returns and review requests are drafted for the owner.",
        time: "16:00",
      },
      {
        text: "Daily sales report and open customer issues.",
        time: "18:00",
      },
    ],
    handles: [
      "Email events from connected apps start an event run.",
      "A mission can watch a supplier delay until the stock lands.",
      "Recipes such as retail-low-stock-alerts, retail-abandoned-cart-emails, and retail-daily-sales-report.",
    ],
    image: "/use-cases/store.jpg",
    imageAlt: "Kraft parcels, tissue, and twine on a packing table.",
    name: "Online store",
    phoneNote: false,
    slug: "online-store",
    summary:
      "Orders, stock, and customer mail become tasks, and refunds wait for the approval mode.",
    tracks: [
      "Open customer issues as tasks",
      "Low-stock items",
      "Refunds waiting on approval",
      "Shipping and returns policy in the knowledge base",
    ],
  },
  {
    accent: "rose",
    approval: [
      "Booking notes, drafts, and supplier lists run freely.",
      "Guest messages and review replies follow the approval mode.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "A reservations sheet or connected booking app",
      "QuickBooks",
    ],
    day: [
      {
        text: "Overnight booking mail and voicemail become tasks.",
        time: "09:00",
      },
      {
        text: "restaurants-table-booking-confirmations drafts tomorrow's confirmations.",
        time: "11:00",
      },
      {
        text: "Supplier orders are drafted from the stock log.",
        time: "14:00",
      },
      {
        text: "Event enquiries become a plan with a follow-up task.",
        time: "16:00",
      },
      {
        text: "The phone line can take a late booking request as a message and a task. It does not confirm the table during the call.",
        time: "22:00",
      },
    ],
    handles: [
      "A US or Canada number takes messages after hours.",
      "A catering meeting joins when the owner asks.",
      "Recipes such as restaurants-table-booking-confirmations, restaurants-supplier-orders, and restaurants-event-booking-enquiries.",
    ],
    image: "/use-cases/restaurant.jpg",
    imageAlt: "Plated dishes on a restaurant pass under warm lights.",
    name: "Restaurant and catering",
    phoneNote: true,
    slug: "restaurant-catering",
    summary:
      "Bookings, supplier orders, and event enquiries stay on the board, and guest messages follow the approval mode.",
    tracks: [
      "Each booking request as a task",
      "Event enquiries as a plan",
      "Supplier orders",
      "Hours and allergy notes in the knowledge base",
    ],
  },
  {
    accent: "teal",
    approval: [
      "Receipt capture, drafts, and checklists run freely.",
      "Client chasers and invoice reminders follow the approval mode.",
      "Payment actions wait in Always ask, and Approve for me still asks on money.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "QuickBooks or Xero",
      "Google Drive",
      "Google Sheets",
    ],
    day: [
      {
        text: "Missing receipts become a chase list. accounting-missing-receipts-chase can run on a schedule.",
        time: "08:30",
      },
      {
        text: "Client document requests are drafted.",
        time: "11:00",
      },
      {
        text: "Month-end checklist tasks are updated from accounting-month-end-close-checklist.",
        time: "14:00",
      },
      {
        text: "Invoice reminders are drafted. Sending follows the approval mode.",
        time: "16:30",
      },
      {
        text: "Evening wrap of open client items and upcoming tax dates.",
        time: "18:00",
      },
    ],
    handles: [
      "Client calls take messages and create tasks.",
      "A review meeting joins when the owner asks.",
      "A mission can carry a month-end close across several days.",
      "Recipes such as accounting-receipt-capture, accounting-invoice-reminders, and accounting-tax-deadline-reminders.",
    ],
    image: "/use-cases/accounting.jpg",
    imageAlt:
      "An open ledger, folders, and a calculator on an accountant's desk.",
    name: "Accounting firm",
    phoneNote: true,
    slug: "accounting-firm",
    summary:
      "Receipts, deadlines, and client chasers stay on a clock, and money actions follow the approval mode.",
    tracks: [
      "Missing documents as tasks",
      "Month-end steps as a plan",
      "Tax dates on the calendar",
      "Engagement scope in the knowledge base",
    ],
  },
  {
    accent: "lime",
    approval: [
      "Scheduling drafts, tasks, and checklists run freely.",
      "Client confirmations and review requests follow the approval mode.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "Google Sheets for the job log",
      "QuickBooks",
    ],
    day: [
      {
        text: "Today's jobs and access notes are listed from the calendar and the job sheet.",
        time: "07:00",
      },
      {
        text: "New quote requests become tasks. cleaning-quote-follow-up can chase unanswered quotes.",
        time: "09:00",
      },
      {
        text: "Staff timesheets and supply orders are drafted.",
        time: "12:00",
      },
      {
        text: "Job feedback requests are drafted after completed visits.",
        time: "16:00",
      },
      {
        text: "Evening wrap of unfinished jobs and tomorrow's first site.",
        time: "18:00",
      },
    ],
    handles: [
      "A US or Canada number takes booking messages and creates tasks.",
      "Recipes such as cleaning-job-scheduling, cleaning-quote-follow-up, and cleaning-contract-renewals.",
      "A mission can track a new commercial contract until the first clean is done.",
    ],
    image: "/use-cases/cleaning.jpg",
    imageAlt: "A cleaner's caddy and folded towels in a sunlit kitchen.",
    name: "Home cleaning service",
    phoneNote: true,
    slug: "home-cleaning",
    summary:
      "Quotes, recurring visits, and crew notes stay scheduled, and client messages follow the approval mode.",
    tracks: [
      "Each quote and visit as a task",
      "Recurring contracts and renewal dates",
      "Supply orders",
      "Access rules in the knowledge base",
    ],
  },
  {
    accent: "indigo",
    approval: [
      "Candidate research, briefs, and interview tasks run freely.",
      "Candidate email and outreach follow the approval mode.",
      "Offer letters and any payment follow the approval mode. Approve for me still asks on legal and money wording.",
    ],
    apps: [
      "Gmail or Outlook",
      "Google Calendar",
      "Ashby or another ATS if connected",
      "Slack",
    ],
    day: [
      {
        text: "New applicants become tasks. candidate-sourcing can find matches for an open role, for review.",
        time: "08:30",
      },
      {
        text: "interview-scheduling proposes slots from the calendars.",
        time: "10:00",
      },
      {
        text: "brief-hiring-manager-on-candidate prepares a short brief. It does not invent gaps.",
        time: "13:00",
      },
      {
        text: "Follow-ups to candidates are drafted. Sending follows the approval mode.",
        time: "16:00",
      },
      {
        text: "Evening wrap of open roles, interviews tomorrow, and offers waiting.",
        time: "18:00",
      },
    ],
    handles: [
      "Candidate calls take messages and create tasks.",
      "An interview debrief meeting joins when the owner asks.",
      "A mission can keep an open role moving until an offer is accepted.",
      "Recipes such as candidate-sourcing, interview-scheduling, and brief-hiring-manager-on-candidate.",
    ],
    image: "/use-cases/recruiting.jpg",
    imageAlt: "A recruiter seen from behind during a video interview.",
    name: "Recruiting agency",
    phoneNote: true,
    slug: "recruiting-agency",
    summary:
      "Open roles, interviews, and candidate follow-ups stay visible, and outreach follows the approval mode.",
    tracks: [
      "Each candidate next step as a task",
      "Interview times on the calendar",
      "Offers waiting on a signature",
      "Role requirements in the knowledge base",
    ],
  },
];

export function getUseCase(slug: string): UseCase | undefined {
  return USE_CASES.find((item) => item.slug === slug);
}
