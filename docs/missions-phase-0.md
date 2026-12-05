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
Notices are sent when approvals are waiting and when a mission finishes.

## Action classes (rules)

| Class | Actions | Behaviour |
|---|---|---|
| auto | research, draft | Done and logged |
| ask | send_outreach, send_followup, book_meeting, commit_terms | Approval queue, unless listed in `autoApprove` |
| never | pay, share_private_data | Refused. Owners cannot switch these on |

Limits per mission: `maxSendsPerDay`, `maxContacts`, `maxCycles`, `cycleEveryHours`.

## Not done yet

- Contacts and deals as tables. The planner keeps contacts in the timeline for now.
- Editing a mission's rules after it starts. Create a new mission for now.
- Quiet hours are stored and tested, but not yet enforced by the planner.
- Migration `0017_mission_phase_0.sql` applies on deploy. Do not run it locally.
