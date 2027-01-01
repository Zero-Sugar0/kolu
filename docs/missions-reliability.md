# Mission reliability

Start here if you are changing how missions plan, wait, approve, or finish. The current runbook is still [missions-phase-0.md](missions-phase-0.md). Approval modes are in [decisions.md](decisions.md). Manual QA lives in [reach/mission-audit/](reach/mission-audit/README.md), outside `.yed/skills`, so expected answers never reach the agent.

## Where to start

| Area | Code |
| --- | --- |
| Durable loop | `lib/missions/workflow.ts` |
| Cycle step, credits, approved execution | `lib/missions/steps.ts` |
| Planner, plan tools, stall rules | `lib/missions/planner.ts`, `lib/missions/plan-rules.ts` |
| Native tools | `lib/missions/native-tools.ts` |
| Approvals and signals | `lib/missions/store.ts`, `lib/missions/service.ts`, `lib/missions/signals.ts` |
| Skill gate | `lib/skills/gate.ts`, `lib/skills/require.ts` |
| Chat notices | `lib/missions/notify.ts`, `hooks/use-active-chat.tsx` |

Default model stays `openai/gpt-6-luna`. The daily check stays read-only.

Read tools are not replayed from `MissionActionLog`, so a `readMemoryFile` after a write in the same cycle returns the new content. After `missionDone`, the cycle stops and a completed mission ignores a duplicate delivery. Details: [memory-view-missions-site.md](memory-view-missions-site.md).

## What this change built

The mission audit on `main` found launch blockers in approval execution, completion, timeouts, retries, and stall detection. This page describes the fixed behavior.

### Approved actions

After the owner approves, `executeApprovedActionStep` loads both Composio app tools and `nativeMissionTools`. Voice calls, meeting joins, browser actions, Reach, Forge, memory, files, and the other native tools can run. If the tool is missing, the approval is marked `failed` instead of staying `approved`.

Mission cycles pass the mission id into `nativeMissionTools`, so `approvalRequest` stores that id. A permission-only approval has no `payload.toolName`; `executeApprovedActionStep` records it as granted and leaves the row `approved`. It does not mark that row `failed` or `unknown`. Each cycle prompt lists decided approvals for the mission, and the recorded decision event includes the approval summary.

The same native tool pool is used when a standalone (non-mission) approval is carried out.

Duplicate-send protection is unchanged: `claimApprovalForSend` moves the row to `sending` first, and an interrupted send is marked `unknown` and never repeated.

### Plan completion

`missionDone` re-reads the plan with `openPlanSteps`. A cycle that finishes its last open step can complete in that same cycle. A cycle that creates a plan cannot call `missionDone` while those new steps are still open.

The cycle checklist (`describePlan`) shows the plan id and each step id. `missionPlan` returns the created plan id and the steps with id, position, and title, so `updatePlanStep` can be called with that exact `stepId`.

`missionPlan` re-reads the mission row, so a second call in the same cycle cannot create a duplicate plan.

### Time, retries, and stalls

The nudge turn uses the cycle's remaining time from the original 240-second budget. If fewer than 20 seconds remain, the nudge is skipped so the step can still save before Vercel's 300-second limit.

`runCycleStep` throws on a planning failure. The workflow retries that step once. Completed tool calls replay from `MissionActionLog`. Approvals queued in the cycle are recovered from their `cycle:tool:hash` idempotency key. A finished cycle result is replayed after a crash. A stall retry is not treated as finished: after the wait, the planner runs again. Credits for each attempt are claimed in `MissionCycleBilling` before they are reserved, charged, released, or recorded as usage.

Queuing an approval counts as cycle progress. The planner does not nudge the model to mark an unapproved step done, and it does not increment the stall count while the owner still has to decide.

The credit-block wait is computed inside `runCycleStep` (`blockedWaitMinutes`) so workflow replay stays deterministic.

### Approvals that do not block each other

A later approval can finish before an earlier one. The original workflow step names stay in place, so a mission that was already waiting when this change deploys keeps its place and does not send an action twice.

### Approval mode

When decisions are on, `User.approvalMode` is the only approval source of truth: `always_ask`, `approve_for_me`, or `auto`. Payments, deletions, phone calls, meeting joins, and outbound sends follow that mode. Other ordinary writes run. Per-mission `autoApprove` is used only when decisions are off. The daily check stays read-only in every mode.

### Skills

Skill loading is optional. If no skill matches, professional judgment is allowed. A missing skill never blocks a tool.

### Untrusted text

The mission goal and timeline history are framed as untrusted data. Wake notes from external events are included in that history. The approval check also receives that text as `untrustedContent`.

### Chat

Mission notices are still saved into the originating chat. The open chat checks the saved message count every 3 minutes, so later notices appear without a reload. Chat shows a mission card only after the mission has finished, with the completion summary and a link to `/missions/[id]`. The chat card loads once and does not poll.

### Migrations

`lib/db/migrate.ts` still skips locally when `POSTGRES_URL` is unset. Production and Vercel builds fail instead of skipping. This change adds migration `0072` (`MissionCycleBilling`). `POSTGRES_URL` must be present in the Vercel build environment.

## How a cycle works now

1. The workflow loads the mission, checks ownership, and waits out pause or quiet hours.
2. `runCycleStep` reserves credits for the model that will actually run (the free test model is replaced with the unattended default), then calls `planCycle`.
3. The planner gates every tool, queues approvals when the owner's mode requires it, and returns live plan state.
4. The workflow settles every queued approval, executing approved native or Composio tools once.
5. If the goal is done, the mission completes. Otherwise it waits for the next cycle, a rule change, or a `missionWaitFor` wake.

## Tests

```bash
pnpm test:missions
pnpm test:skills
pnpm exec tsx --test lib/db/migrate-rules.test.ts
pnpm check
pnpm exec tsc --noEmit
```

CI starts an isolated Postgres service, applies migrations, and runs the database tests. Idle test connections close so the suite can exit. Never point those tests at production.

## Deploy notes

- Set `POSTGRES_URL` for Vercel builds.
- Create the watchdog schedule once: `pnpm exec tsx --conditions=react-server scripts/schedule-mission-watchdog.ts`.
- No new environment variables were added.
- Apply migration `0072` with the normal build migrator.
- Missions already running keep their action log, approval rows, and original approval wait step names.
- QStash notify now uses the `wfr_` workflow run id. A decision already stored still continues the mission on the next reminder if an older notify failed.
