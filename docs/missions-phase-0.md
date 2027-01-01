# Missions: how they run

The filename `missions-phase-0.md` is historical. This page is the current missions runbook.

A mission is a goal Yed works toward over days. It plans in cycles, waits between
them, follows the owner's approval mode before mutating actions, and can be
paused, resumed, or stopped at any time.

## Where to find it

- Sidebar: **Missions**. `/missions` lists missions and the approval queue.
- `/missions/[id]` shows the goal, limits, pending approvals, the timeline, and the
  Pause, Resume and Stop controls.
- In chat: `missionCreate`, `missionList`, `missionPause`, `missionResume`, `missionStop`.
  Chat shows a mission card only after the mission has finished, with the completion
  summary. In-progress missions are followed on `/missions/[id]`. The chat card loads
  once and does not poll.

## Durable shape (`lib/missions/workflow.ts`)

Missions run on **Upstash Workflow (QStash)**. Chat turns stay on Vercel Workflow.

- One Upstash workflow run per mission. The run calls `POST /api/workflows/missions`,
  which QStash invokes with the mission id. The route is on the public webhook
  allowlist in `lib/auth/public-webhook-routes.ts`, enforced by `proxy.ts`. QStash's
  signature check is what protects it.
- Workflow step budget: `DEFAULT_STEP_BUDGET` is 700. `MISSION_STEP_BUDGET` can lower
  it for a staging test. A cycle may take up to 60 model steps.
- Create the watchdog schedule once per deployment with
  `pnpm exec tsx --conditions=react-server scripts/schedule-mission-watchdog.ts`.
- Each cycle: plan (`runCycleStep`), settle every queued approval, then wait for the next cycle. A later approval can finish before an earlier one.
- The wait is `waitForEvent` on `mission:<id>:signal` with a timeout of the cycle
  length. A timeout means the cycle is due.
- **Pause** sets status `paused` and signals the run. The run then waits on the same
  event with a 7-day timeout, and loops back to wait again if it times out while still paused.
- **Resume** sets status `active` and signals the run.
- **Rule edits** signal `rules`, so the run re-waits with the new interval.
- **Stop** sets status `stopped` and cancels the run. The stop signal is sent only if cancel fails, because notifying a cancelled run returns HTTP 400 from QStash `/v2/notify`. Rule-edit signals are best-effort after the rules are saved.
- An approval waits on `mission-approval:<id>` for up to 7 days. An approved action that
  is reached while the mission is paused or in quiet hours is held until it may run.
- Signals are sent with the run id, so QStash keeps them if the run is not waiting yet.
  The run always re-reads the database after a signal, so an early signal is harmless.
- Status changes go through `canTransition`, so a late step cannot revive a stopped mission.

Required env: `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`,
`PUBLIC_API_BASE_URL`. When `QSTASH_WORKER_BASE_URL` is set, mission starts and
Upstash Workflow step callbacks use that origin. The serve route passes that
public origin as `baseUrl` so Railway's reverse proxy cannot rewrite callbacks
to localhost.

## Operating guide (`lib/missions/skills/mission-operator`)

The mission operator skill is an index plus references. The index (`SKILL.md`)
goes into every cycle's prompt: how a cycle works, the rules that always apply,
what to do when something is missing or fails, and the list of references. Each
reference (outreach, customer-support, finding-clients, onboarding-employees,
crm-and-pipeline) is read by the model with `readMissionReference` only when it
needs it. The owner's own `instructions` and `profile` memory files are added
to the prompt too.

Editing the skill is editing files in that folder. The folder is bundled with
the workflow route (`outputFileTracingIncludes` in `next.config.ts`).

## Planner (`lib/missions/planner.ts`)

Each cycle calls the owner's selected model with the goal, the operating guide, the
owner's memory files, and the last 15 timeline events. A cycle may take up to 60 model
steps and 240 seconds. A cycle that runs out is recorded, and the next cycle carries on. It can call the owner's connected app tools (Composio).
Every call goes through a gate:

| Tool name pattern | Action class | Behaviour |
|---|---|---|
| read (GET, LIST, FIND, SEARCH, …) | research | Runs now |
| deletion (DELETE, REMOVE, DESTROY, TRASH, …) | delete | Follows the owner's approval mode when decisions are on. When decisions are off, always asks |
| payment-like (PAY, CHARGE, TRANSFER, PURCHASE, REFUND, …) | pay | Follows the owner's approval mode when decisions are on. When decisions are off, always asks |
| outbound (SEND, REPLY, EMAIL, INVITE, BOOK, …) | send_outreach | Follows the owner's approval mode when decisions are on. When decisions are off, runs unless the injection guard holds it |
| any other write (including batch tools) | draft | Runs unless an inner tool is a payment, deletion, call, or meeting join |

Batch tools (names containing MULTI_EXECUTE, EXECUTE_TOOL or BATCH) are judged by the
tool slugs in their input, so a deletion or payment inside a batch still asks.

Queued actions are not retried by the model. They run after the owner approves,
in `executeApprovedActionStep`, which loads Composio tools and native mission
tools, then checks the mission status and the limits again.

`approvalRequest` inside a mission stores that mission's id. A permission-only
approval (no tool payload) is recorded as granted and is not executed as a tool.
The next cycle prompt lists this mission's decided approvals (id, decision,
time, summary, reason, and note) and tells the model to act on an approved
permission within its caps, and not to retry a rejected or expired one. The
timeline event for a decision includes the approval summary.

The model also gets internal tools: `missionNote`, `missionPlan`, `missionWaitFor`,
`readMissionReference`, and `missionDone`. Each cycle's checklist includes the
plan id and every step id. `missionPlan` returns the created plan id and each
step's id, position, and title, so the cycle can pass that exact `stepId` to
`updatePlanStep`. `missionDone` re-reads the live plan and refuses to finish
while any step is still open.

When decisions are on, the owner's approval mode (`always_ask`, `approve_for_me`,
`auto`) decides whether a mutating action runs. See [decisions.md](decisions.md)
and [missions-reliability.md](missions-reliability.md).

## Notifications

Every notice is stored on the timeline. If the owner has Telegram or Slack linked, the
same text is posted to the preferred channel. A failed post never fails the mission.
Notices are also written into the chat that started the mission (see "Model and chat").

## Rules (editable while live)

Set when the mission starts, and changed any time from the mission page or with
`missionUpdateRules` in chat. A change applies from the next cycle, and a waiting
mission re-waits with the new interval straight away.

| Rule | Meaning |
|---|---|
| `cycleEveryMinutes` | Minutes between cycles (1 to 43,200) |
| `maxCycles` | The mission finishes after this many cycles, with no wait after the last one |
| `autoApprove` | Used only when decisions are off. When decisions are on, the owner's approval mode is the source of truth |
| `quietHours` | `{ startHour, endHour, timeZone }`. Cycles and approved sends are held until the window ends. `null` turns it off |

Quiet hours are checked in the owner's time zone. A window can cross midnight
(for example 21 to 7).

## Model and chat

- A mission uses the model selected in the chat that started it. Missions created
  from `/missions` use the model in the `chat-model` cookie.
- The chat id is stored with the mission. Its start, cycle summaries, approvals,
  pause, resume, stop, and completion are written into that chat as assistant
  messages, and also posted to Telegram or Slack when linked. An open chat checks
  the saved message count every 3 minutes, so mission notices appear without a
  reload.

## Action classes

| Class | Actions | Behaviour |
|---|---|---|
| auto | research, draft, book_meeting, commit_terms, knowledge_update | Done and logged, unless the injection guard holds them |
| approval mode | send_outreach, send_followup, pay, delete, place_call, join_meeting | Follow the owner's mode when decisions are on |
| confirm | pay, delete, place_call, join_meeting | When decisions are on, follows the owner's approval mode (`approve_for_me` still asks for critical actions). When decisions are off, always waits. Memory deletion always asks, including in `auto`. |

## Migrations

Apply migrations locally with `pnpm db:migrate`. Deploy runs the same migrator
before `next build`. Mission tables started in `0017` and `0018`; later
migrations continue the chain. See [database.md](database.md).

## Not done yet

- Customer CRM records live in the owner's connected CRM, Google Sheets, or Notion. Yed also stores follow-up `Contact` rows created from meetings and calls.
- Failed runs: when a step fails after its retries, the failure callback marks the mission `failed`, records the error, and notifies the owner. Planning cycles retry once, since each one is slow and costly. A retry reuses the action log, recovers queued approvals, and does not charge the same cycle twice.

## Quick test (run in chat)

Inbox check (needs Gmail connected through Composio). Read-only, so it runs without asking:

"Start a mission titled 'Inbox check test' with the goal: 'Read-only check. Cycle 1: list up to 5 unread emails and call missionNote with a one-line summary of each. Cycle 2: check again and note how many are new. Cycle 3: call missionDone with a short summary.' Use cycleEveryMinutes 3 and maxCycles 3, then tell me the mission id."


Ask Yed: "Start a mission titled 'Pause and resume test' with the goal: 'This is a
test. Cycle 1: call missionNote with "cycle 1 done". Cycle 2: call missionNote with
"cycle 2 done". Cycle 3: call missionNote with "cycle 3 done", then call missionDone
with the summary "all three cycles done".' Use cycleEveryMinutes 3 and maxCycles 3.'

Expected: start notice in chat, cycle 1 now, cycle 2 after about 3 minutes, cycle 3
after about 6, then a completion message. Pause during a wait to check it holds, and
resume to check it continues.
