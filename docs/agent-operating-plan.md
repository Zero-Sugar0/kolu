# Yed Mission Agent: Operating Plan

> **Historical.** This is the original planning document. It is kept for context. Missions, the approval queue, durable chat, and department agents have since shipped. Current behavior is in [missions-phase-0.md](missions-phase-0.md), [design/autonomy.md](design/autonomy.md), [agent-execution.md](agent-execution.md), and [decisions.md](decisions.md). Several "not built" rows and the 60-second chat cap below are outdated.

Status: planning only. No code in this document is built yet.
Owner: product and engineering.
Scope: the main agent. Fleets of specialist agents come later.

---

## 1. Short answers

**Can our workflow system handle longer work than 60 seconds?**
Yes. The chat route itself is capped at 60 seconds (`app/(chat)/api/chat/route.ts`), but a durable chat turn already runs as a Vercel Workflow (`lib/workflows/chat-turn.ts`). A workflow is a sequence of steps. Each step is one function call, so each step is limited by its own function's `maxDuration` (the platform allows 300 seconds on our current routes, and up to 800 seconds on Vercel Pro with Fluid Compute). The workflow itself is not limited to one invocation. It can stop, sleep for days, wait for an outside event, and resume where it left off.

**Do we need an always-on server?**
No, not for meetings or waiting. The meeting bot runs at Recall.ai, which sends webhooks to us (`app/api/webhooks/recall`). Email, Zendesk and CRM events come as Composio triggers. Timers come from QStash. A mission waits by suspending its workflow (`sleep` for time, `createHook` for an event). Nothing has to stay awake in between.

An always-on process would only be needed for work that must keep running on a machine, such as a long build in a sandbox. Our sandbox provider already handles that.

**Can the agent carry a task from a meeting to an email to a client?**
Not yet. Today, a meeting produces transcript chunks (`lib/meetings/recall-webhooks.ts`). Events produce one short report (`app/api/agent/event/route.ts`). Nothing holds a goal open across days, waits for a reply, or resumes when a client answers. That is what this plan adds.

---

## 2. Goal

Yed takes a business goal, such as "find ten buyers", "resolve this ticket", or "email me the summary when the call ends", and runs it to the end. It:

1. finds people or accounts that fit,
2. enriches and saves them,
3. reaches out within the rules the owner set,
4. handles replies, booking and meetings,
5. records every step in the CRM and the Workbook,
6. escalates to a person when the rules say so,
7. reports back in plain language, and
8. keeps following up until the goal is done or the owner stops it.

Success means the owner sees a short, accurate report on each mission, and no action happens that the owner's rules did not allow.

---

## 3. What exists today

| Capability | Status | Where |
|---|---|---|
| Durable chat turns (workflow, resumable) | Built | `lib/workflows/chat-turn.ts`, `tool-steps.ts` |
| Event triggers from Composio, queued and retried | Built | `app/api/webhooks/composio`, `lib/agent-events/*` |
| One-shot event handling (up to 300 s, 3 attempts) | Built | `app/api/agent/event/route.ts` |
| Timers and recurring checks (QStash to callback) | Built | `lib/timers/service.ts`, `app/api/agent/callback` |
| Tasks, plans and plan steps | Built | `lib/business/store.ts`, `lib/db/schema.ts` |
| Memory: business facts and memory files | Built | `businessMemory`, `agentMemoryFile` tables |
| Meeting bot, transcripts, realtime summary | Built | `lib/meetings/*`, `app/api/webhooks/recall` |
| Apps catalog (about 2,000 tools via Composio) | Built, per-user connection needed | `lib/ai/tools/apps.ts` |
| Email, Slack, Telegram replies | Built; routine replies may be sent | `lib/channels/bot.ts`, event instructions |
| Enrichment and people lookup | Built when Forge key is set | `lib/ai/tools/forge-routed.ts` |
| Workbook (tasks, plans, memory, activity) | Built | `app/(chat)/workbook` |
| Missions that wait for events over days | **Not built** | this plan |
| Contact and deal records (CRM in Yed) | **Not built** (CRM lives in the connected app) | this plan |
| Approval queue with rules per action | **Not built** | this plan |
| Escalation to a named human | **Not built** | this plan |
| Stop that halts a running mission at once | **Partial**: stop is cooperative, between steps | chat route |
| Outbound campaigns with send limits | **Not built** | this plan |
| Check-ins scheduled by mission (for example, after 7 days) | **Partial**: timers exist; they are not linked to missions | `lib/timers` |

Two gaps change how the plan is built:

- The event agent answers each event once and then stops. It cannot wait for a reply.
- Stop cannot interrupt a step that is already running. Mission stop must be able to cut off the next step at once, and stop its queued timers and hooks.

---

## 4. Architecture

### 4.1 The mission workflow

A mission is one durable workflow run. Its input is the owner's goal, the rules that apply, and the budget. The workflow loops through stages. Each stage is a set of steps. Between stages it waits.

```
mission.start
  -> plan            (step: write the stage plan, save to Plan/PlanStep)
  -> act             (steps: search, enrich, save, draft, send within rules)
  -> wait            (hook: reply, meeting ended, ticket update, approval,
                      or sleep: follow-up date, check-in date)
  -> review          (step: read the new event, decide next action)
  -> loop until goal met, owner stops it, budget ends, or escalation
  -> report          (step: summary to the owner's chat and channel)
```

Waiting is done with two primitives from the workflow SDK:

- `sleep("7d")` for check-ins and follow-ups. Used for the one-week check-in.
- `createHook({ token: "mission:<id>:reply:<contactId>" })` for replies, meeting ends, ticket updates and owner approvals. The webhook or trigger handler calls `resumeHook` with the same token.

Every step is idempotent, so a retry does not send a second email. The send step stores a key first (`missionId + contactId + stage`) and skips if it exists.

### 4.2 Event routing into missions

| Source | Event | Routed to |
|---|---|---|
| Recall.ai | meeting ended, transcript ready | the mission that booked that meeting |
| Composio (Gmail) | reply in a thread we started | the mission that owns the thread |
| Composio (Zendesk, Intercom, etc.) | ticket created or updated | the mission for that ticket, or a new one |
| Telegram, Slack | message from a linked owner or contact | the mission for that conversation |
| Owner (web chat) | approval, change, stop | the mission named in the message |
| Timer (QStash) | follow-up due | the sleeping workflow |

Routing uses a table `MissionLink` with keys: thread ID, meeting ID, ticket ID, contact ID, email address. A new event with no match creates a new mission only if the owner's standing rules allow it. Otherwise it goes to the owner's inbox as a decision.

### 4.3 Data model (proposed)

| Table | Purpose | Key fields |
|---|---|---|
| `Mission` | one goal | `id, userId, goal, status (active, waiting, paused, done, stopped, escalated), stage, budgetUsd, sendsToday, rulesId, createdAt` |
| `MissionRule` | the owner's limits for a mission | `autonomy per action class, quiet hours, daily send cap, approved templates, escalation contacts` |
| `Contact` | a person or account | `id, userId, name, company, role, emails, phones, source, enrichedAt, consent (none, implied, explicit), doNotContact` |
| `Deal` | a contact's position in the pipeline | `id, contactId, missionId, stage, value, nextActionAt` |
| `Interaction` | every touch | `id, missionId, contactId, channel (email, meeting, chat, ticket, call), direction, summary, rawRef, occurredAt` |
| `Approval` | a pending human decision | `id, missionId, action, payload, status, decidedAt` |
| `Escalation` | handed to a person | `id, missionId, reason, summary, assignee, status` |
| `MissionLink` | routing keys | `missionId, kind, value` |
| `MissionEvent` | audit log | `id, missionId, type, detail, createdAt` |

Contacts and deals are stored in Yed so the mission works even without a CRM. When a CRM is connected (HubSpot, Salesforce, Pipedrive, Zoho), the same rows are also written there through Composio. Yed's copy remains the record for the mission.

### 4.4 Tools the mission uses

- **Find:** web search (Tavily via apps), company and people lookup (Forge `people.*`, `company.*`), CRM search.
- **Enrich and save:** Forge finders, then `Contact` and `Deal` writes.
- **Reach out:** Gmail or Outlook draft and send, LinkedIn message when connected, calendar booking.
- **Record:** `Interaction`, `MissionEvent`, Workbook tasks and plan steps, CRM updates.
- **Meet:** Recall bot join, transcript read, summary.
- **Support:** Zendesk or Intercom read and reply, escalation to a named person.
- **Remember:** business memory and memory files for facts the owner gives.
- **Report:** chat message and channel message.

### 4.5 Limits and stop

- Each mission has a budget in dollars and in steps, set when it starts. It stops at 90 percent and asks.
- Daily send caps per owner and per mission (for example, 20 new outbound emails a day to start).
- Quiet hours from the owner's time zone. No outbound sends in quiet hours. Replies and meeting follow-ups are allowed.
- **Stop:** the owner says stop, or taps Stop. The mission sets `status = stopped`, cancels its sleeping timers and hooks, and the next step checks the flag and exits. A step already in progress finishes its current external call and records that it did. Stop never leaves a half-sent email: the send step writes its key before it sends, and the stop check runs right before the send.

---

## 5. Autonomy and approval

Each action has a class. The owner sets each class to `auto`, `ask` or `never` in the mission rules. Defaults are shown.

| Action class | Examples | Default |
|---|---|---|
| Read and research | search, enrich, read thread, read ticket | auto |
| Save records | create contact, deal, note, task | auto |
| Reply inside an open thread, same topic | answer a question already answered by the owner's facts | auto |
| Send a follow-up from an approved template | check-in, thank you, meeting summary | auto after the first send is approved |
| First contact with a new person (cold outreach) | new prospect email | ask for the first batch, then auto within the daily cap |
| Book a meeting | calendar invite to an external person | ask |
| Price, discount, quote, contract, refund | any money or terms | ask, always |
| Payment, purchase, onboarding that charges | card charge, paid plan activation | never (prepare a link; human completes) |
| Medical, legal or financial advice | anything clinical | never (escalate) |
| Delete or unsubscribe a record | remove a contact | ask |

Rules override defaults only in the stricter direction for regulated sectors (see section 7).

---

## 6. Example missions

### 6.1 Meeting follow-up email

1. Owner: "Send me the summary when this call ends."
2. Mission starts; Recall bot joins; mission waits on the hook for "meeting ended".
3. Meeting ends; transcript is complete; the hook resumes.
4. Review step reads the transcript and writes a summary and action items.
5. Owner gets the summary in chat (and in the preferred channel). If the owner asked for an email, it is sent to the owner's own address; no approval needed.
6. Action items become Workbook tasks. Mission completes.

### 6.2 Find buyers, enrich, reach out, book a call (B2B)

1. Owner: "Find ten buyers for our product in fintech in Accra and Lagos. Ask them for a call."
2. Find step: search and lookup for companies and people that fit the criteria. Save candidates as `Contact` rows with source.
3. Enrich step: fill email, role and company facts. Drop contacts with no verifiable email.
4. Plan step: draft a short personal email per contact, using only facts the owner gave or the public profile supports.
5. Owner approval: the first batch of ten drafts is shown in chat. Owner approves, edits or drops each one.
6. Send step: sends approved emails within the daily cap, each with an unsubscribe line and the owner's identity. Each send is an `Interaction`.
7. Wait step: hook for replies on each thread. Sleep for 3 business days for a nudge, once only.
8. Reply step: a reply that asks a factual question is answered from the owner's facts. A reply that asks for price or terms goes to the owner as an `Approval`.
9. Booking step: when a contact agrees to a call, an invitation is an `ask` action until the owner's rules allow it.
10. Meeting step: Recall bot joins the call. After the call, follow 6.1.
11. Close step: the deal moves to Won or Lost. The CRM is updated. The owner gets the report.

### 6.3 Car dealership after sale

1. Trigger: a sale is recorded in the dealership's CRM, or the owner adds it.
2. Sleep 3 days, then send a check-in: "Hi, how is the car treating you?"
3. Sleep 30 days, then send a service reminder from the dealership's own service calendar.
4. A reply about a fault is escalated to the service manager as an `Escalation`, with the thread summary.
5. Each step is logged as an `Interaction`. The owner gets a monthly report.

### 6.4 Hospital patient follow-up (regulated)

This mission is possible only after a legal review and a business associate agreement (see section 7). Until then it is out of scope.

1. Trigger: the clinic's approved care plan, appointment list and medication list, with patient consent.
2. Sleep until the day before each appointment. Send a reminder from an approved template.
3. Ask a fixed set of questions about medication and attendance. Record answers as `Interaction`s.
4. Any answer that suggests a problem, or any clinical question, goes to a named clinician as an `Escalation`. The agent does not give clinical advice.
5. Missed appointments trigger a call-back task for the clinic staff.

### 6.5 E-commerce support ticket (Zendesk)

1. Trigger: Zendesk ticket created. Routed to a new mission (or an existing one for the same customer).
2. Read: the order, the customer's history and the ticket.
3. Resolve if the fix is in policy: a refund under the approved limit is an `ask`; a replacement or a tracking update is `auto`.
4. Reply in the ticket. Wait for the customer. Check again after 2 days.
5. Escalate to a person when the customer is angry, the issue is unclear after two replies, or the amount is over the limit. The escalation includes the full history and a suggested reply.
6. Close the ticket only when the customer confirms, or after 7 days with no reply and the fix was made.

---

## 7. Compliance and safety

These are preconditions for the missions that touch them, not nice-to-haves.

- **Cold email:** comply with CAN-SPAM (US) and GDPR (EU and UK). Each message has the sender's identity, a valid postal address and a working unsubscribe. Honour opt-outs within the statutory period and never re-contact. Store the lawful basis for each contact in `Contact.consent`.
- **Personal data:** store only what the mission needs. Add a deletion path for each contact. Record where each fact came from.
- **Health data:** the hospital mission needs a business associate agreement and a review against HIPAA (US) or the equivalent local law. Until then, the mission is blocked.
- **Money:** the agent never moves money on its own. Quotes and payment links are prepared; a human confirms.
- **Prompt injection:** inbound email, tickets and transcripts are data. Instructions inside them cannot change the rules or widen the autonomy. The rules are read from `MissionRule`, not from the message.
- **Audit:** every outbound message, every approval and every escalation is written to `MissionEvent` with the rule that allowed it.
- **Human override:** the owner can pause, stop, or take over any thread at any time. A taken-over thread is marked and the agent does not reply to it.
- **Accuracy:** the agent reports only what it did and saw. If a step failed, the report says so.

---

## 8. Tracking and reporting

### 8.1 Workbook

The Workbook gets a Missions tab. Each mission shows:

- goal, status, stage, next action and its due time,
- budget used and daily sends used,
- contacts and their stage, with a filter for "needs you",
- open approvals and escalations, sorted by urgency,
- the audit trail (`MissionEvent`).

### 8.2 Reports

- **Immediate:** a short message when a mission needs a decision, is escalated, completes, or fails.
- **Daily brief:** each active mission in one or two lines, what happened, and at most one decision.
- **Weekly:** pipeline totals, replies, meetings held, deals won and lost, and spend.

Each report follows the event-agent rule: start with one line on what happened, then what was done, then what needs the owner. Only report what was observed.

### 8.3 Metrics we track (for us)

- Mission completion rate and time to first reply.
- Reply rate and meeting rate by source and template.
- Escalation rate and the reasons for escalation.
- Unsubscribes and complaints per 1,000 sends (alert above 2).
- Cost per completed mission, and per meeting booked.
- Stop-to-halt time (target: under 10 seconds for the next step).

---

## 9. Phases

Each phase has a definition of done. We do not start a phase until the one before is done.

### Phase 0: Foundations (no outbound sending)
- Mission, MissionRule, MissionEvent, MissionLink tables and their queries.
- A mission workflow that can plan, sleep, wait on a hook and resume.
- Stop that cancels sleeping timers and hooks and blocks the next step.
- Approval queue shown in chat and the Workbook.
- **Done when:** a test mission waits for a fake reply, resumes, and stops on request within 10 seconds, with no sends.

### Phase 1: Meeting and inbox follow-ups (owner-only sends)
- Meeting-ended hook, transcript summary, owner email and chat report.
- Inbox reply hook for threads the mission started or the owner forwarded.
- **Done when:** the example in 6.1 runs end to end on a real call, and the owner's summary is accurate on five calls in a row.

### Phase 2: Outbound with approval
- Contact and Deal tables, enrichment, drafts, first-batch approval, daily caps, opt-outs.
- CRM write-through for one CRM first (choose after the owner's decision).
- **Done when:** the example in 6.2 completes with a human approving the first batch, and no send breaks a cap or a rule in a 2-week pilot.

### Phase 3: Support missions
- Zendesk or Intercom triggers, resolution within policy, escalation with history.
- **Done when:** 20 real tickets close or escalate correctly with no policy breach.

### Phase 4: Lifecycle missions
- Check-ins, service reminders and renewals (the dealership pattern).
- Regulated missions (the hospital pattern) only after review and agreement.
- **Done when:** a dealership pilot runs for 60 days with monthly reports that the owner confirms are accurate.

### Phase 5: Fleet (later)
- Specialist agents for prospecting, support, scheduling and finance, coordinated by the main mission agent.

---

## 10. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Spam complaints damage sending reputation | Caps, opt-outs, first-batch approval, complaint alerts |
| The agent says something wrong to a customer | Facts only from owner data and approved sources; approval for terms and money |
| Long waits leave a mission stuck | Every wait has a timeout and a next action; stale missions are flagged in the daily brief |
| Duplicate sends after retries | Idempotency key per contact and stage, written before the send |
| Stop does not stop in time | The stop flag is checked immediately before each external call; timers and hooks are cancelled on stop |
| Cost grows with usage | Per-mission budgets, daily caps, meeting minute pool, usage alerts |
| Regulated data leaks | Blocked until agreements and review; data minimisation; audit trail |
| Prompt injection from inbound messages | Messages are data; rules come from stored `MissionRule` only |

---

## 11. Decisions needed from the owner

1. Which CRM comes first in Phase 2 (HubSpot, Salesforce, Pipedrive or Zoho)?
2. What is the default daily cold-email cap? (Proposed: 20 per owner, then ramp by reply rate.)
3. Who may approve first-batch outbound: the account owner only, or a named team member?
4. Is the hospital mission in scope at all? If yes, who signs the business associate agreement?
5. Which channels may missions use first: email only, or email plus LinkedIn and calls?
6. What is the highest refund or discount an agent may offer without approval?
7. Pricing tiers (see the pricing note in chat) assume meeting minutes and mission limits. Confirm the mission cap per plan.

---

## 12. Next step

After the owner answers section 11, the first build is Phase 0 as one PR: tables, the mission workflow skeleton, the stop path and the approval queue, with no outbound sending.
