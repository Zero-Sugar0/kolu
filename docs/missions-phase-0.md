# Missions, Phase 0: durable run, stop, approval queue

Phase 0 is the foundation for missions. It runs a goal as a durable workflow,
lets the owner stop it at any time, and holds every outbound action for
approval. It does not send anything yet. Sending, the planner and the UI come next.

## What is built

| Piece | Where |
|---|---|
| Tables `Mission`, `MissionEvent`, `MissionApproval` | `lib/db/schema.ts`, migration `0017_mission_phase_0.sql` (not applied locally; applies on deploy) |
| Rules: statuses, action classes, quotas, quiet hours | `lib/missions/rules.ts` (pure, tested in `rules.test.ts`) |
| Durable run: cycle loop, sleep, stop signal, approval wait | `lib/missions/workflow.ts` (`"use workflow"`) |
| Steps: one database read or write each | `lib/missions/steps.ts` (`"use step"`) |
| Store queries | `lib/missions/store.ts` |
| Start, stop, decide, shared by routes and chat | `lib/missions/service.ts` |
| HTTP | `app/api/missions` (list, create), `[id]` (detail), `[id]/stop`, `approvals` (pending), `approvals/[id]` (decide) |
| Chat tools | `lib/ai/tools/missions.ts`: `missionCreate`, `missionList`, `missionStop` |

## Durable shape

- Each cycle runs one step, then waits. The wait is `createHook` on the token
  `mission:<id>:signal`, raced against `sleep(cycleEveryHours)`.
- Stop cancels the run, sets status `stopped`, and resumes the signal hook. A
  stop that lands just before the hook exists is caught by a status check after
  the hook is created.
- An ask-class action creates an approval row and waits on
  `mission-approval:<approvalId>` for up to 7 days. If the owner decides before
  the hook exists, the stored decision is used.
- Status moves go through `canTransition`. A stopped, completed or failed mission
  cannot be revived by a late step.

## Action classes

| Class | Actions | Behaviour |
|---|---|---|
| auto | research, draft | Done and logged |
| ask | send_outreach, send_followup, book_meeting, commit_terms | Approval queue, unless the owner added the action to `autoApprove` |
| never | pay, share_private_data | Refused. The owner cannot switch these on |

Outbound sends are capped by `maxSendsPerDay` and `maxContacts`. A quota hit is
logged as `blocked`, not queued.

## Not in Phase 0

- Planner: `runCycleStep` records the cycle and proposes nothing yet.
- Sending through email, Slack, Telegram, or the calendar.
- Approval UI in the workbook. Approvals are listed and decided through the API.
- Contacts and deals as tables. Phase 1 adds them with the first outreach.
- Migration `0017` must be applied on deploy (do not run it locally).
