# Missions: how they run

A mission is a goal Kolu works toward over days. It plans in cycles, waits between
them, asks the owner before anything outbound, and can be paused, resumed, or
stopped at any time.

## Where to find it

- Sidebar: **Missions**. `/missions` lists missions and the approval queue.
- `/missions/[id]` shows the goal, limits, pending approvals, the timeline, and the
  Pause, Resume and Stop controls.
- In chat: `missionCreate`, `missionList`, `missionPause`, `missionResume`, `missionStop`.

## Durable shape (`lib/missions/workflow.ts`)

- One workflow run per mission. Each cycle: plan (`runCycleStep`), handle approvals,
  then wait for the next cycle.
- The wait is a durable hook (`mission:<id>:signal`) raced against `sleep(cycleEveryHours)`.
- **Pause** sets status `paused` and wakes the wait. The run then waits on the hook
  with no timer, so it costs nothing until **Resume**. A pause does not use up a cycle.
- **Stop** cancels the run from outside, sets status `stopped`, and wakes the hook.
- An approval waits on `mission-approval:<id>` for up to 7 days. An approved action
  that is reached while the mission is paused is held until resume.
- Status changes go through `canTransition`, so a late step cannot revive a stopped mission.

## Planner (`lib/missions/planner.ts`)

Each cycle calls the model (`openai/gpt-6-luna`) with the goal, the rules, and the
last 15 timeline events. It can call the owner's connected app tools (Composio).
Every call goes through a gate:

| Tool name pattern | Action class | Behaviour |
|---|---|---|
| read (GET, LIST, FIND, SEARCH, …) | research | Runs now |
| payment-like (PAY, CHARGE, TRANSFER, …) | pay | Refused, always |
| outbound (SEND, REPLY, EMAIL, INVITE, BOOK, …) | send_outreach | Asks, unless the owner allowed it; checked against daily and contact limits |
| any other write | commit_terms | Asks |

Queued actions are not retried by the model. They run after the owner approves,
in `executeApprovedActionStep`, which checks the mission status and the limits again.

The model also gets two internal tools: `missionNote` (progress on the timeline) and
`missionDone` (ends the mission with a summary).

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
| `maxSendsPerDay` / `maxContacts` | Outbound limits, checked before any send |
| `autoApprove` | Outbound actions Kolu may do without asking |
| `quietHours` | `{ startHour, endHour, timeZone }`. Cycles and approved sends are held until the window ends. `null` turns it off |

Quiet hours are checked in the owner's time zone. A window can cross midnight
(for example 21 to 7).

## Model and chat

- A mission uses the model selected in the chat that started it. Missions created
  from `/missions` use the model in the `chat-model` cookie.
- The chat id is stored with the mission. Its start, cycle summaries, approvals,
  pause, resume, stop, and completion are written into that chat as assistant
  messages, and also posted to Telegram or Slack when linked. Messages appear in
  the chat after it reloads.

## Action classes

| Class | Actions | Behaviour |
|---|---|---|
| auto | research, draft | Done and logged |
| ask | send_outreach, send_followup, book_meeting, commit_terms | Approval queue, unless listed in `autoApprove` |
| never | pay, share_private_data | Refused. Owners cannot switch these on |

## Not done yet

- Contacts and deals as tables. The planner keeps contacts in the timeline for now.
- Chat messages from a mission appear after a reload. They do not stream into an open chat.
- Migrations `0017` and `0018` apply on deploy. Do not run them locally.

## Quick test (run in chat)

Ask Kolu: "Start a mission titled 'Pause and resume test' with the goal: 'This is a
test. Cycle 1: call missionNote with "cycle 1 done". Cycle 2: call missionNote with
"cycle 2 done". Cycle 3: call missionNote with "cycle 3 done", then call missionDone
with the summary "all three cycles done".' Use cycleEveryMinutes 3 and maxCycles 3.'

Expected: start notice in chat, cycle 1 now, cycle 2 after about 3 minutes, cycle 3
after about 6, then a completion message. Pause during a wait to check it holds, and
resume to check it continues.
