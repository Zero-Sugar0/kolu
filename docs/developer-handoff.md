# Developer handoff

This is the current handoff for the whole Yed project, including the review-gap work on this branch. Start with [README.md](../README.md), [docs/README.md](README.md), and [review-gaps.md](review-gaps.md). The repository is `zester4/yed`. The product name is Yed.

Merges are left to the owner. Related fixes belong in one pull request so production deploys once. This branch is based on latest `main`, which already includes PR 498.

## Current state

`main` is the source of truth. Production has already applied every migration through `0098`. This tree's latest migration is listed in [database.md](database.md).

The default chat model is `openai/gpt-6-luna`. Decisions use TypeSafe Jev `typesafe-ai/jev-1.16.0` through the Vercel AI Gateway. `DECISIONS_ENABLED` is the global off switch. New Jev checks run live; they are not held in shadow mode. Every decision is still written to `DecisionLog`.

Skill loading is optional. When Jev is confident, Yed pre-loads that one skill body before acting. Jev sees only skill names, short descriptions, and category names. If routing fails or no skill applies, Yed uses professional judgment and tools still run.

Follow-ups after meetings and calls send recaps only to people who attended, and only when a verified email is known. A name is never turned into an address.

## Where to start

| Area | Code |
| --- | --- |
| Chat and durable turns | `app/(chat)/api/chat/route.ts`, `lib/workflows/` |
| Decisions, skill routing, approvals | `lib/decisions/`, [decisions.md](decisions.md) |
| Skills | `.yed/skills/`, `lib/skills/` |
| Missions | `lib/missions/` |
| Events and recipes | `lib/agent-events/`, `lib/recipes/` |
| Meetings and Recall | `lib/meetings/`, [meetings-recall-setup.md](meetings-recall-setup.md) |
| File handles and Composio attachments | `lib/files/handles.ts`, `lib/composio/stage-files.ts`, [composio-files.md](composio-files.md) |
| Telegram HTML sends | `lib/channels/telegram-html.ts`, `lib/channels/telegram-send.ts`, [telegram-formatting.md](telegram-formatting.md) |
| Follow-ups | `lib/followups/`, [follow-through.md](follow-through.md) |
| Schema and migrations | `lib/db/schema.ts`, `lib/db/migrations/` |
| CI | `.github/workflows/ci.yml` |

## Architecture

Yed is a Next.js App Router app. Chat, event, and recipe turns use Vercel Workflow. Missions use Upstash Workflow on QStash. PostgreSQL is the source of truth.

When decisions are on, `User.approvalMode` is the single source of truth: `always_ask`, `approve_for_me`, or `auto`. Payments, deletions, phone calls, meeting joins, and outbound sends follow that mode. Memory deletion (`forgetMemory`, `deleteMemoryFile`) always asks, including in `auto` and when decisions are off. Other ordinary writes run.

Jev skill routing groups the catalog by business category, picks a category, then a skill. The chosen skill body is loaded only after that pick.

A pasted meeting link is matched to the owner's synced calendar event with the same URL around that time. When a match exists, the bot is sent through Recall Calendar V2 so participant emails can be provided. If that event already has a bot, Yed reuses the existing meeting and bot. Otherwise Yed uses Create Bot.

## Key decisions

- Keep the three approval modes and their thresholds.
- Keep `DECISIONS_ENABLED` as the kill switch. Do not add a second shadow rollout for the new checks.
- Do not send full `SKILL.md` bodies or reference files to Jev.
- Do not invent an email from a display name.
- Do not change browser tools, onboarding, or the design system as part of unrelated work.
- Guest chat keeps the skill tools `find_skill`, `list_skills`, `load_skill`, and `read_skill_resource`.

## How to continue

1. Read this page and the guide for the area you are changing.
2. Branch from latest `main`.
3. Update docs in the same change.
4. After editing `.yed/skills`, run `pnpm exec tsx scripts/build-skills.ts` and commit the generated files.
5. Run `pnpm check`, `pnpm exec tsc --noEmit`, and the unit suites for the area you touched.
6. Push the branch and open or update one pull request against `main`.
7. Leave the merge to the owner.

## Remaining testing

- Manual mission QA in `docs/reach/mission-audit/` is still Not Run until a person runs it.
- Confirm Jev skill routing pre-loads a matching skill and does not block tools when nothing matches.
- Confirm an urgent event is not skipped as FYI, and a low-value event can be skipped before credits are reserved.
- Confirm `missionDone` keeps working when Jev is not confident the goal was delivered, and that a mission can still finish after repeated unconfident checks.
- Confirm a pasted meeting link that matches a synced calendar event creates a calendar bot.
- Ask Recall support to enable participant emails. Then join a calendar-linked meeting and check that `participant_events.update` stores emails on the roster.
- Confirm Follow-ups can confirm an unresolved participant in one step, and that later meetings reuse the saved name-to-email mapping.

## Pull request workflow

Keep related work in one pull request. Push the branch, open the PR against `main`, wait for CI, and leave merge to the owner. Do not merge unless the owner asks.
