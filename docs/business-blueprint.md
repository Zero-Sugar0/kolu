# How I'd run a business with yed

Based on `origin/main` at `74c88b1`, dated 30 December 2026.

A blueprint for running three very different businesses on yed, hour by hour, using only the tools, recipes, missions, calls, meetings, channels and approval modes that exist in the code today (origin/main, commit 74c88b1), with the gaps named plainly.

## Contents

- [What yed can do as a whole](#what-yed-can-do-as-a-whole)
- [The operating system I would use](#the-operating-system-i-would-use)
- [Approval modes for every kind of action](#approval-modes-for-every-kind-of-action)
- [Business 1: an HVAC company](#business-1-an-hvac-company)
- [Business 2: a multi-location dental practice](#business-2-a-multi-location-dental-practice)
- [Business 3: a B2B marketing agency](#business-3-a-b2b-marketing-agency)
- [How nothing slips](#how-nothing-slips)
- [Comparing the three](#comparing-the-three)
- [Onboarding checklist for a new business](#onboarding-checklist-for-a-new-business)
- [Gaps to build next](#gaps-to-build-next)

## What yed can do as a whole

If I were yed's agent, I would run a business as its operations manager, front desk, bookkeeper's assistant and sales coordinator in one, working for the owner and answering to the owner's approval mode. yed already has most of the pieces a small or mid-sized business needs to stop losing things: a phone line that an AI agent answers and can call out on, a meeting bot that joins and talks, an inbox and calendar reached through connected apps, a Workbook of tasks, plans, calendar, memory, answers, activity, follow-ups and autopilot, long-running missions, scheduled and trigger-based recipes, a daily check, lead autopilot, a browser and a computer, and a follow-up pipeline that turns every finished call and meeting into commitments and chases them.

The honest limit is that yed is the coordinator, not the system of record for customers, jobs or money. yed does not keep a CRM, contacts book, job board or ledger of its own. That is by design: the business's own apps hold those records. Customer and pipeline records live in the apps the business connects through Composio (a CRM, Google Sheets, Notion, QuickBooks, Xero and so on), and yed's own follow-up contacts are created only from meetings and calls. So "nothing is lost" depends on connecting the right apps and on yed writing every enquiry, promise and decision into tasks, plans, memory and those apps.

| Area | What exists today | Needs |
| --- | --- | --- |
| Chat and channels | Web chat plus the owner's linked Slack, Telegram, WhatsApp and iMessage conversations, sharing one history | Channel setup per provider |
| Phone calls | A business number answered by a voice agent (takes messages, transfers, creates tasks, logs outcomes, books callbacks); outbound calls with `callPlace` | Twilio voice bridge; US or Canada numbers only |
| Meetings | Recall bot joins by link, talks live, reads chat and screenshare; follow-up afterwards | Recall.ai; calendar auto-join is optional |
| Connected apps | Composio meta-tools (search, then run actions) across hundreds of apps; app triggers start event runs and recipes | Each business connects its own apps |
| Work tracking | Tasks with assignee, priority and due date; plans with steps; yed calendar with reminders; timers | Built in |
| Background work | Missions, recipes (691 in the catalog), daily check, autopilot, timers, event runs | QStash |
| Follow-through | After each call or meeting: summary, commitments, tasks, missions, recap drafts, chasers, digest | Gmail or Outlook to send recaps |
| Leads and research | Forge and Reach catalogs, department agents (`lead-finder`, `company-researcher`, `person-enricher`, `contact-verifier`), web search | `FORGE_API_KEY` / `REACH_API_KEY`; spends catalog credit |
| Browser and computer | chuskybrowser (58 browser tools, including purchases), computer and sandbox tools | `CHUSKYBROWSER_API_KEY` for the browser |
| Memory | Memory files, business memory facts, knowledge base, automatic fact extraction, hybrid search | Built in |
| Output | Pages, dashboards, charts, diagrams, PDF, Word, spreadsheets, `sendFile` | Built in |

## The operating system I would use

Whatever the business, I would run the same loop. Each part below is a real yed feature, and the three scenarios later only change the content.

1. **Capture every inbound signal.** Phone calls on the yed number, new email or form events from connected apps (Composio triggers start an event run, and matching trigger recipes), the owner's messages on web or a linked channel, and meetings the bot attends.
2. **Turn it into a record the same hour.** `createTask` for one action with an assignee and due date, `createPlan` for multi-step work, `calendarAdd` with a reminder, and the connected CRM or sheet for the customer record. `saveMemory` and the memory files hold standing facts.
3. **Do the safe work, ask for the rest.** Reads, drafts, tasks, memory and documents run freely. Payments, deletions, phone calls, meeting joins and every outbound email, message, post or outreach follow the owner's approval mode.
4. **Close the loop after every conversation.** The follow-up pipeline reads the transcript, stores decisions and commitments, creates tasks and missions, drafts recaps to verified contacts, and schedules chase checks.
5. **Review on a clock.** The daily check messages the owner only when something needs them. Recipes run on a schedule or a trigger. Missions work a goal in cycles. The hourly mission watchdog also sweeps stuck follow-ups.
6. **Report.** `businessReport` for tasks and plans, `showDashboard` and `showPage` for figures, `createSpreadsheet` or `createPdfDocument` for files, `notifyOwner` for anything urgent.

### Where each kind of fact lives

| Store | Tools | What I would keep there |
| --- | --- | --- |
| Memory files (defaults: `instructions`, `profile`, `notes`, `business`, `brand-voice`, `team`, `goals`, `customers-notes`, plus `interactions`) | `readMemoryFile`, `writeMemoryFile`, `editMemoryFile`, `searchMemoryFiles`, `listMemoryFiles` | Standing instructions, team roster and roles, service areas, escalation rules, tone |
| Business memory | `saveMemory`, `listMemory`, `forgetMemory` | Short durable facts, one per key, such as the on-call technician this week |
| Knowledge base (up to 500 entries) | `knowledgeSearch`, `knowledgeRead`, `knowledgeProposeEntry` | Prices, hours, policies, FAQ answers; changes wait for the owner |
| Workbook | `createTask`, `updateTask`, `listTasks`, `createPlan`, `updatePlanStep`, `calendarAdd`, `calendarList` | Every open job, promise, deadline and appointment yed owns |
| Follow-ups | `followupList` | What was promised on each call or meeting, and whether it was kept |
| Connected apps | Composio actions | Customer, job, invoice and pipeline records in the business's own CRM, sheet or accounting app |

## Approval modes for every kind of action

The approval mode is one setting per business (`always_ask`, `approve_for_me`, `auto`; the default is `always_ask`). When decisions are on, it governs payments, deletions, phone calls, meeting joins and every outbound email, message on any channel, public post and outreach, on web chat, channels, events, recipes, missions, autopilot, calls, meetings and follow-ups. Follow-up sends only ever go to verified contacts; an unverified address stays an owner task in every mode.

| Mode | What happens to a gated action |
| --- | --- |
| Always ask | Waits for the owner. Approvals stored for missions, events, follow-ups, meetings and calls also appear as an Approve / Decline card in the owner's preferred linked channel. |
| Approve for me | A safety check runs first. The critical blocklist always asks: money (pay, refund, invoice, price, subscription), deletion, auth and credentials, legal and contracts. Otherwise Jev approves only if the action matches the request and is safe, with high confidence; if unsure or unavailable, it asks. |
| Auto | Runs when the injection guard is clear, and holds when that check is uncertain. It does not apply the critical blocklist, so payments and deletions can run. |

The daily check is the exception: it reads connected apps only, and its high-impact actions never run, even in Auto. My recommended settings by action type, for a business that is new to yed:

| Action | Recommended | Why |
| --- | --- | --- |
| Reads, drafts, tasks, plans, memory, documents, timers | Runs freely | Not gated |
| Routine replies to customers who wrote in (booking confirmations, hours, directions) | Approve for me | Routine and matched to the request; money and legal wording still asks |
| Recaps and chasers after calls and meetings | Approve for me, or Always ask at first | Only verified contacts; two chasers at most |
| Cold outreach and lead autopilot sends | Always ask | Contacts someone who has not contacted the business |
| Quotes, invoices, payment reminders | Always ask | Money wording is on the critical blocklist in Approve for me |
| Refunds, payments, purchases in the browser | Always ask | Real money |
| Outbound phone calls (`callPlace`) | Always ask | Each call needs the owner's yes |
| Meeting joins (`meetingJoin`) | Always ask | Only when the owner asks |
| Public posts and review replies | Always ask | Public and hard to undo |
| Deleting anything, contracts, price changes | Always ask | Critical blocklist |

> **One mode per business.** yed stores a single approval mode, not one per action type. The table above is how I would advise an owner to choose: start on Always ask, move to Approve for me once the drafts look right, and keep Auto for businesses that accept that payments and deletions can run without a check.

## Business 1: an HVAC company

Scenario: a heating and cooling company with an office manager, a dispatcher and six field technicians. It does repairs, installs and seasonal maintenance contracts, and takes emergency calls. Apps I would ask it to connect: Gmail or Outlook, Google Calendar, QuickBooks, Google Sheets (job log and maintenance contracts), and Jobber, Housecall Pro or ServiceTitan if it uses one (all have skills in yed). Leads come from the phone, the website form, Google Business Profile and referrals.

### A typical day, hour by hour

| Time | What I do | Tools |
| --- | --- | --- |
| Overnight | The voice agent answers after-hours calls, takes the caller's name, address, problem and callback number, and creates a task. A no-heat or gas-smell call is marked urgent and the owner is told. | Voice agent, `create_task`, `notifyOwner` |
| 06:45 | Morning check-in: overdue tasks, approvals waiting, today's calendar, urgent overnight calls and messages. I message the owner only if something needs them. | Daily check, `listTasks` (`overdueOnly`), `approvalList`, `calendarList` |
| 07:15 | Build the day's dispatch: jobs and visits on the calendar, technician assignments from the team memory file, parts still missing. | `calendarList`, `readMemoryFile` (team), connected job app or sheet |
| 08:00 | Inbox triage: new enquiries, quote requests, supplier emails, unpaid invoices. Each enquiry becomes a task with a due time; replies are drafted. | Event runs, Gmail / Outlook actions, `createTask` |
| 09:00 | Quote follow-ups: open quotes with no answer get a drafted follow-up for approval. | Recipe `construction-quote-follow-up`, mission |
| 10:30 | Site-visit scheduling for installs: propose slots, book on the calendar with a reminder, draft the confirmation. | `calendarList`, `calendarAdd`, `construction-site-visit-scheduling` |
| 12:00 | Midday check-in. Callbacks promised on morning calls are checked against follow-ups. | Daily check, `followupList` |
| 13:00 | Outbound calls the owner approved: confirm tomorrow's maintenance visits, chase a supplier for a part. | `callOptions`, `callPlace`, `callGet` |
| 15:00 | Lead finding: property managers and small commercial buildings in the service area, enriched and scored, added to autopilot. | `autopilotCreate`, `lead-finder`, `searchGoogleMaps`, `findPeople`, `verifyEmail` |
| 16:30 | Job close-out: completed jobs become invoice drafts in QuickBooks; review requests are drafted. | `trade-job-photos-to-invoice`, `trade-review-requests` |
| 17:30 | Evening wrap: what was done, what is open, who owes what, tomorrow's first jobs. Unpaid jobs are listed. | `businessReport`, `trade-invoice-chase`, `showPage` |
| After hours | Emergency line stays answered; anything urgent becomes an urgent task and an owner notice. | Voice agent, `createTask` |

### Calls, meetings and the field team

- Inbound calls: the voice agent answers with the business greeting, checks prices, hours and policies in the knowledge base, takes a message, transfers to the office, creates tasks, logs the outcome, marks do-not-call numbers and schedules callbacks. It cannot book into a calendar or send email during the call, so bookings are finished afterwards from the call's follow-up.
- Outbound calls: placed with `callPlace` only to numbers the owner asked for, between 08:00 and 21:00 in the owner's time zone, capped at 10 an hour, 100 a day and 2 per person a day. Each opens with an automated-call disclosure. Retries are off unless the owner turns them on.
- Every finished call runs the follow-up pipeline: summary, commitments, tasks for the office or technicians, a recap draft to a verified email, and chase checks.
- Meetings: for a commercial install bid or a supplier review, the owner pastes the meeting link and asks me to join with `meetingJoin`. Afterwards the same follow-up pipeline runs.
- Field team: technicians are tracked by name as task assignees and in the team memory file. Messages to technicians go out through the connected apps the business uses (for example Slack or Gmail), and each send follows the approval mode. Workspace members (owner, admin, member) share the business's yed workspace.
- Internal conversations: `conversationSearch` and `conversationRead` find what was agreed earlier across web chats and the owner's linked channel threads.

### Recurring recipes, missions and autopilot

| Item | Schedule | Purpose |
| --- | --- | --- |
| Daily check-ins | 06:45, 12:00, 17:30 on weekdays | Overdue work, approvals, urgent calls |
| `construction-quote-follow-up` | Every weekday | Quotes that went quiet |
| `trade-invoice-chase` (Unpaid job reminders) | Twice a week | Finished jobs with no payment |
| `trade-review-requests` | Every day | Ask happy customers for a review |
| `trade-warranty-follow-up` | Every week | Warranty visits and claims |
| `trade-seasonal-promotion` | Monthly, before each season | Maintenance-contract offers, drafted for approval |
| `construction-cashflow-forecast` | Every week | Cash coming in and going out |
| `painter-job-schedule` (Weekly job route and crew plan) | Every week | Plan next week's visits and crews |
| Mission: maintenance-contract renewals | Cycles every day, quiet hours overnight | Track contracts ending in 60 days and prepare renewal drafts |
| Autopilot: commercial leads | Hourly cycles, budget set by owner | Find, enrich, score and reach property managers |

Recipes can run every day, every weekday, every 3 days, twice a week, weekly or monthly, or start from a connected-app trigger. There is no HVAC-specific recipe category, so I would adapt the construction, cleaning and service-business recipes above.

### What I would track

| Thing | Where |
| --- | --- |
| Every enquiry and its next step | Task with due date; customer row in the connected CRM or job sheet |
| Quotes sent and not answered | Plan per quote, follow-up task |
| Maintenance contracts and renewal dates | Sheet or CRM, plus calendar reminders |
| Promises made on calls | Follow-ups and commitments |
| Unpaid invoices | QuickBooks, checked by `trade-invoice-chase` |
| Service area, call-out fees, emergency rules | Knowledge base |
| Technician skills, on-call rota | team memory file |

## Business 2: a multi-location dental practice

Scenario: a dental practice with three locations, front-desk staff at each, hygienists and dentists. Its day is appointments, recalls, insurance claims, lab cases and patient questions. Apps to connect: Gmail or Outlook, Google Calendar, the practice's sheet or CRM for patient lists, QuickBooks, and Typeform for intake forms. yed is not a clinical system: it handles scheduling, communication and admin, and clinical decisions stay with the clinicians. Patient data handling must follow the practice's own privacy rules.

### A typical day, hour by hour

| Time | What I do | Tools |
| --- | --- | --- |
| Overnight | The voice agent answers calls, takes messages and callback requests, and flags urgent dental pain as an urgent task. | Voice agent, `create_task`, `request_callback` |
| 07:30 | Opening check-in per location: today's appointments, cancellations, unconfirmed bookings, waiting list. | Daily check, `calendarList`, `healthcare-clinic-opening-checklist` |
| 08:00 | Appointment reminders and confirmations drafted for tomorrow's patients. | `healthcare-appointment-reminders` |
| 09:00 | Inbox and forms: new-patient intake, insurance questions, refill-type requests routed to staff as tasks. | Event runs, `healthcare-new-patient-intake` |
| 10:00 | Cancellations: offer freed slots to the waiting list, drafted for approval. | `healthcare-waiting-list-offers`, `dental-emergency-slot-holds` |
| 11:30 | Recalls: patients due for hygiene visits get a drafted reminder. | `dental-hygiene-recall`, `healthcare-recall-reminders` |
| 13:00 | Insurance claims: check claim status emails, list claims stuck over 30 days. | `dental-insurance-claim-status` |
| 14:00 | Lab cases: track crowns and dentures due back before booked appointments. | `dental-lab-case-tracking`, `dental-denture-order-tracking` |
| 15:30 | Treatment plans not accepted: drafted follow-ups for approval. | `dental-treatment-plan-follow-up` |
| 17:00 | Reviews and feedback: draft review requests and replies to new reviews. | `dental-smile-review-requests`, `dental-waiting-room-feedback` |
| 18:00 | Evening wrap: no-shows to follow up, tomorrow's gaps, unpaid balances, staff rota gaps. | `healthcare-no-show-follow-up`, `healthcare-staff-rota`, `businessReport` |
| Monthly | Production report and practice KPIs across the three locations. | `dental-monthly-production-report`, `dental-practice-kpi-sheet`, `showDashboard` |

### Calls, team and records

- Phone: one yed number can be answered by a voice agent with the practice's greeting and rules; each plan includes one number and extra numbers are billed monthly. The agent takes messages, transfers and books callbacks, but cannot book appointments itself during the call.
- Outbound reminder calls only happen if the owner asks, and each call follows the approval mode. Most reminders are better as drafted email or messages.
- Team: each location's front desk is named as task assignee; rota and holiday cover live in the calendar and the team memory file.
- Patient records: kept in the practice's own system or sheet. yed's follow-up contacts only come from calls and meetings.
- Knowledge base: opening hours per location, accepted insurance, cancellation policy and prices, so the voice agent and chat answer consistently.

### Recurring recipes and missions

| Item | Schedule | Purpose |
| --- | --- | --- |
| Daily check-ins | 07:30, 12:30, 18:00, every day | Gaps, cancellations, urgent messages |
| `healthcare-appointment-reminders` | Every day | Tomorrow's reminders |
| `dental-hygiene-recall` | Every week | Patients due for cleaning |
| `dental-insurance-claim-status` | Twice a week | Stuck claims |
| `dental-lab-case-tracking` | Every weekday | Lab work back in time |
| `dental-treatment-plan-follow-up` | Every week | Unaccepted treatment plans |
| `dental-patient-reactivation` | Every month | Patients not seen in 18 months |
| `dental-vendor-invoice-approval` | Every week | Supplier invoices for the owner |
| `dental-equipment-service-schedule` | Every month | Equipment servicing dates |
| Mission: fill next week's gaps | Daily cycles | Track open slots and waiting-list offers until filled |

## Business 3: a B2B marketing agency

Scenario: a 15-person agency with account managers, designers and freelancers, serving retainer clients. Its risks are missed client approvals, late deliverables, unbilled time, slipping retainers and a thin new-business pipeline. Apps to connect: Gmail or Outlook, Google Calendar, Slack (as a connected app, to read team channels), Asana or Monday, HubSpot or Pipedrive, Harvest, QuickBooks, Google Drive, Google Analytics, and meeting links for client calls.

### A typical day, hour by hour

| Time | What I do | Tools |
| --- | --- | --- |
| 07:30 | Morning brief: client emails overnight, deliverables due this week, approvals waiting on clients, meetings today. | Daily check, Gmail actions, Asana actions, `calendarList` |
| 08:30 | Meeting prep: a brief for each client call, with open commitments from the last meeting with that contact. | `sales-call-prep-brief`, `followupList`, `meetingCalendarList` |
| 09:30 | Join the client status call when the owner asks; the bot talks live, reads chat and screenshare. | `meetingAgentList`, `meetingJoin`, `meetingInspectScreen` |
| 10:30 | After the call: follow-up creates tasks for account managers, a tracking mission for multi-day work, and a recap draft to the client. | Follow-up pipeline, `meeting-notes-to-tasks` |
| 11:30 | Client approval reminders: work waiting on client sign-off. | `agencies-client-approval-reminders` |
| 13:00 | New business: inbound leads triaged, prospects researched, proposals drafted. | `inbound-lead-triage`, `prospect-research`, `agencies-new-business-proposals` |
| 14:30 | Lead finding: companies matching the ideal client profile, enriched and verified. | `autopilotCreate`, `searchCompanies`, `enrichCompany`, `findWorkEmail`, `verifyEmail` |
| 15:30 | Team: time-tracking reminders, project status board, freelancer onboarding tasks. | `agencies-time-tracking-reminders`, `agencies-project-status-board` |
| 16:30 | Ad performance alerts for client campaigns. | `agencies-ad-performance-alerts` |
| 18:00 | Evening wrap: deliverables at risk, client replies owed, pipeline changes. | `businessReport`, `pipeline-review`, `notifyOwner` |
| Friday | Weekly client reporting drafts and the weekly executive brief. | `agencies-client-reporting`, `weekly-exec-brief` |
| Month end | Retainer invoicing drafts and renewal flags. | `agencies-retainer-invoicing`, `contract-renewal-flags` |

### Meetings, calls and internal conversations

- Meetings are the agency's main conversation. The owner pastes the link and asks me to join; calendar auto-join exists only when a Google or Outlook calendar is connected for Recall and the feature is enabled.
- In a meeting the bot can create tasks, read business facts, read and send meeting chat, inspect the screenshare and share a page.
- After each meeting, the follow-up pipeline stores decisions and commitments, and the next meeting or call with the same verified contact loads the open commitments and last summary.
- Internal conversations: with Slack connected as an app, I can read team channels for blockers and decisions; the owner's own linked Slack DM with yed is where the owner talks to me and receives notices.
- Browser: chuskybrowser can check client websites, pull reports from portals without an API, and collect competitor pages; purchases and form submissions follow the approval mode.

### Recurring recipes, missions and autopilot

| Item | Schedule | Purpose |
| --- | --- | --- |
| Daily check-ins | 07:30, 13:00, 18:00 on weekdays | Client replies owed, deadlines |
| `agencies-client-approval-reminders` | Every weekday | Work stuck on client sign-off |
| `agencies-project-status-board` | Every weekday | Project status across clients |
| `agencies-time-tracking-reminders` | Every weekday | Unlogged time |
| `pipeline-review` | Every week | New-business pipeline |
| `agencies-client-reporting` | Every week or month | Client reports, drafted |
| `agencies-competitor-ad-monitoring` | Every week | Competitor ads for clients |
| `agencies-retainer-invoicing` | Every month | Retainer invoices, drafted |
| `contract-renewal-flags` | Every month | Retainers ending soon |
| Mission: renew three retainers | Cycles every 2 days | Prepare renewal conversations and track replies |
| Autopilot: 20 qualified prospects | Hourly cycles, budget set by owner | Find, enrich, score, outreach, check replies |

## How nothing slips

| Safety net | What it does |
| --- | --- |
| Follow-up pipeline | Every finished call or meeting is queued once, then turned into a summary, commitments, tasks, missions, recap drafts and a single owner digest. |
| Commitment checks | Each open commitment gets a check before and on its due date. Owner and teammate commitments remind the owner; outside commitments draft a chaser to a verified contact. |
| Chaser limits | At most two sent chasers (+1 day, then +3 days on the standard cadence), in weekday business hours; then an owner task says who hasn't delivered what. A reply stops chasing. A rejected or expired chaser becomes an owner task. |
| Undated promises | An owner check-in after three business days; no deadline is invented. |
| Approval expiry | Follow-up approvals expire after 24 hours, with one reminder first, then become an owner task. |
| Follow-up sweep | The hourly mission watchdog also recovers ended interactions with no follow-up, failed enqueues, stale jobs, missing transcripts and missing chase timers. |
| Mission watchdog | Finds stalled or orphaned mission runs, restarts or notifies, and re-notifies at most once a day. |
| Daily check | Reviews overdue tasks and approvals at the owner's chosen times and messages only when something needs them; also sends a weekly review of calls, open tasks and pending approvals. |
| Timers | One-time and recurring checks (`timerSet`, `timerRecurring`) wake the agent later; results go to the owner's linked channel or latest chat. Recurring checks run on the owner's saved time zone, and are refused until one is saved. |
| Calendar reminders | `calendarAdd` can set a reminder before or at the start time. Times with no UTC offset use the owner's saved time zone; with none saved, the call is refused rather than read as UTC. |
| Dates and free time | `resolveDateTime` reads a date the owner gave and shows it in their zone. `calendarFindFreeSlots` offers open times inside working hours (9:00 to 17:00 by default). |
| Tasks and plans | `archiveTask` and `archivePlan` close an item and keep its history. Nothing is deleted. |
| Contacts and follow-ups | `contactSet` changes a contact's name, company or do-not-contact flag. Marking a contact verified needs the owner's approval. `followupAdd` adds an action for the owner to an existing follow-up; yed does not chase it. |
| Memory and documents | `recallMemory` searches saved facts and memory files together. `listDocuments` finds the owner's documents by title or kind. |
| Digest and history | `ownerDigest` lists what needs the owner in the next 24 hours. `activityLog` shows recent actions and their outcomes. `availableCapabilities` reports which optional abilities are on. |
| Event retries | App events are retried up to 5 times; a recipe retry never re-enters a run already running, so nothing is sent twice. |
| Call retries | Optional outbound retries; after the limit, an owner callback task is created. |

## Comparing the three

| Area | HVAC company | Dental practice | B2B agency |
| --- | --- | --- | --- |
| Main inbound | Phone calls, emergencies | Phone, bookings, forms | Email, meetings |
| Key yed strength | Voice agent plus follow-ups | Recipes for recalls and reminders | Meetings plus follow-ups |
| Money tracking | QuickBooks, unpaid job reminders | QuickBooks, claims, production report | QuickBooks, retainers, time tracking |
| Team coordination | Dispatcher and technicians as assignees | Front desk per location | Account managers, Slack channels |
| Lead finding | Commercial buildings, property managers | Mostly inbound and reactivation | Autopilot prospecting |
| Calls out | Visit confirmations, suppliers | Rare; reminders by message | Rare |
| Biggest gap felt | No job board or dispatch of its own | No patient records of its own | Pipeline kept in the connected CRM |

## Onboarding checklist for a new business

These are setup steps for any business joining yed. None is marked done here, because this is a template rather than a record of one business.

1. **Finish onboarding answers.** Business facts and knowledge are saved, and profile, business and brand-voice memory files are filled.
2. **Set the time zone.** Dates, reminders, chasers and call hours use the owner's saved time zone.
3. **Connect core apps.** Gmail or Outlook, Google Calendar or Outlook calendar, the accounting app, and the CRM, sheet or job app that holds customers.
4. **Fill the knowledge base.** Hours, prices, policies and FAQ answers, per location if needed.
5. **Write the team memory file.** People, roles, who handles what, escalation rules.
6. **Set up the phone number and voice agent.** Greeting, may and must-not rules, transfer number, and the call time zone on the Calls page.
7. **Link the owner's channels.** Slack, Telegram, WhatsApp or iMessage, then choose the preferred channel for updates.
8. **Choose the approval mode.** Start on Always ask; move to Approve for me once drafts are trusted.
9. **Set check-in times.** For example a morning, midday and evening check on working days.
10. **Install recipes.** Pick from the catalog for the industry, set each schedule or trigger.
11. **Start missions and autopilot.** One mission per multi-day goal; autopilot for lead goals with a budget.
12. **Follow-up settings.** Chasers on, cadence chosen, call retries as the owner prefers.

## Gaps to build next

Ranked by how much each one limits running a whole business.

1. **New follow-up contacts default to verified.** This gap is closed: new contacts start unverified and are marked verified only from a trusted source. See [follow-through.md](follow-through.md).
2. **Channels are the owner's link, not a customer inbox**. Slack, Telegram, WhatsApp and iMessage connect the owner to yed. Customer messages on those apps are not received as customer enquiries, and yed has no SMS sender.
3. **Approvals from channel chats need the web**. When a request started in a linked channel waits for approval, the owner is told to open the same chat on the web and use the Allow card. Approve / Decline cards in the channel cover stored approvals from missions, events, follow-ups, meetings and calls.
4. **Voice agent cannot act during a call**. Calls only take messages, transfer, create tasks, log outcomes and schedule callbacks. No booking, email or app actions on the call; no call recording; transcripts are stored but not summarised on their own (the follow-up pipeline summarises afterwards).
5. **Phone numbers are US and Canada only**. Businesses elsewhere cannot get a local yed number today.
6. **Follow-ups only send by email**. A contact with only a phone number stays an owner task until a verified email is known.
7. **One approval mode for everything**. An owner cannot set Always ask for payments and Approve for me for routine replies at the same time.
8. **No weekly stale task and plan sweep**. Offered earlier, not built. Old open tasks rely on the daily check noticing them.
9. **Industry recipe coverage**. There is no HVAC or home-services category; construction, cleaning and service recipes have to be adapted.
10. **Read-only app classifier**. Research prefers Composio tool hints such as `readOnlyHint` and `destructiveHint`. A missing `readOnlyHint` does not refuse a clear read. `destructiveHint` maps to a deletion. See [tools-and-composio.md](tools-and-composio.md).
