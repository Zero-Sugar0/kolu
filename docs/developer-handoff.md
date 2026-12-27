# Developer handoff

This page is the current handoff for the mission reliability work on pull request 421. Start with [README.md](../README.md), [docs/README.md](README.md), and [missions-reliability.md](missions-reliability.md).

## Current state

PR 421 is open against `main` and must not be merged until a person reviews it. It contains:

- The original mission audit fixes: approved native tools, live `missionDone` plan checks, cycle timeout, retry, stall progress, approval-mode copy, deterministic credit waits, skill exemption for `missionWaitFor`, untrusted prompt framing, and chat notices.
- Review follow-ups: stall retries plan again, original approval workflow step names stay in place, cycle billing is claimed before credits move, CI runs database tests on an isolated Postgres service with trust auth and no stored password, idle test connections close so those suites can exit, and untrusted frames strip their own delimiters.
- After merging `main`, chat mission cards appear only when a mission has finished, and `/api/messages/count` polling stays at 3 minutes.
- Production follow-ups: read-only Composio batches and `notifyOwner` no longer ask for approval, approval cards use plain language, leftover harmless pending approvals are released when the mission reads them, QStash notify uses the `wfr_` workflow run id, and a broken chat stream still saves the reply text.

Default model remains `openai/gpt-6-luna`. The daily check stays read-only. Skills are still required before actions.

## Where to start

| Area | Code |
| --- | --- |
| Mission loop | `lib/missions/workflow.ts` |
| Cycle billing and stall replay | `lib/missions/steps.ts`, `lib/missions/cycle-replay.ts` |
| Approval classification | `lib/missions/rules.ts`, `lib/policy/classify.ts`, `lib/missions/native-tool-rules.ts` |
| Approval cards | `lib/missions/approval-copy.ts` |
| QStash signals | `lib/missions/signals.ts`, `lib/missions/run-id.ts` |
| Chat stream | `lib/workflows/chat-chunks.ts`, `lib/workflows/tool-steps.ts` |
| CI database | `.github/workflows/ci.yml` |

## Architecture and decisions

Missions run on Upstash Workflow. Chat runs on Vercel Workflow. Approval mode is the single source of truth when decisions are on. Research and drafts run in every mode, including `always_ask`. Consequential actions still follow the owner's mode. Prompt-injection checks still apply.

A Composio batch is classified by its inner tool slugs. A batch of reads is research. A batch that includes a send, payment, or deletion takes the strongest of those actions. Workbench and connection-management calls are not blanket-allowed.

QStash workflow run ids are stored bare on the mission and signaled as `wfr_<id>`. Notify without that prefix returns HTTP 400, so an approval decision was saved but the waiting run was not woken until its reminder timeout.

Durable chat saves the reply from the run stream. If a tool output arrives before its call chunk, the UI stream used to throw `No tool invocation found` and the pipe failed. The transform now supplies the missing call, and reply save falls back to collected text.

## How to continue

1. Read this page and `docs/missions-reliability.md`.
2. Make the change on a branch from latest `main`, or continue on `cursor/fix-mission-reliability-a21a` if you are finishing PR 421.
3. Update docs in the same change.
4. Run `pnpm check`, `pnpm exec tsc --noEmit`, and the unit suites for the area you touched.
5. Push the branch and open or update one pull request. Do not merge unless the owner asks.

## Remaining testing

- Manual QA in `docs/reach/mission-audit/` is still Not Run.
- After deploy, confirm a read-only research mission does not queue `notifyOwner` or read-only Composio batches.
- Confirm approving a mission action wakes the run immediately.
- Confirm a stalled mission plans again after its retry wait.
- Confirm `POSTGRES_URL` is set for Vercel builds. Migration `0072` adds `MissionCycleBilling`.

## Pull request workflow

Keep related mission fixes in one pull request so production deploys once. Push the branch, open the PR against `main`, wait for CI, and leave merge to the owner.
