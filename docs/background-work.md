# Background work

Work that runs when the owner is not in the chat. Most of it needs QStash.

When `QSTASH_WORKER_BASE_URL` is set, QStash HTTP callbacks and Upstash Workflow missions go to that origin. Redeploy that worker with the same commit as Vercel so mission Telegram notices use the HTML formatter. Recipe ticks and event turns stay on the primary Vercel origin because they start Vercel Workflow. Incoming QStash signatures are checked against that public URL, not the localhost URL Next.js sees behind Railway's reverse proxy. See [deployment.md](deployment.md).

## Recipes

Reusable automations. Catalog: [`lib/recipes/catalog.ts`](../lib/recipes/catalog.ts). Runner: [`lib/recipes/runner.ts`](../lib/recipes/runner.ts). Durable entry: [`lib/workflows/recipe-turn.ts`](../lib/workflows/recipe-turn.ts). A retry does not re-enter a run whose lease is still live, so a crashed attempt cannot send the same action twice. A running row that has not been touched for 15 minutes can be claimed again. The hourly watchdog restarts those stale runs. Monthly schedules clamp to the last day of the next month, so 31 January becomes 28 February.

- Step cap: 28
- Scheduled tick: hourly (`0 * * * *`). When `QSTASH_WORKER_BASE_URL` is set, QStash calls the worker route `app/api/agent/recipes-tick`. That route lists due recipes and, only if any are due, publishes to the primary Vercel route `app/api/agent/recipes`. `start(durableRecipeRun)` stays on Vercel. When the split is off, QStash still calls `/api/agent/recipes` directly.
- An idle tick only lists due recipes. The catalog, skills, and durable runner load when a recipe is due
- Trigger recipes start from Composio events
- Tools go through the background policy gate
- Skill pre-load uses `withRoutedSkill`

UI and HTTP: `/api/recipes/*`.

## Timers

One-time and recurring timers. [`lib/timers/service.ts`](../lib/timers/service.ts).

- Maximum delay: 7 days. Commitment chase checks use kind `followup` and chain longer waits the same way calendar reminders do.
- Delivery: QStash → `POST /api/agent/callback`
- An arm timer is claimed before it sets the real reminder. The reminder uses a stable idempotency key, so a retry cannot schedule two reminders.
- Step cap: 16
- A timer that cannot be scheduled is marked failed. The follow-up sweep reschedules missing commitment chase timers.
- Without `QSTASH_TOKEN`, timers return an error and are not scheduled
- `timerSet` is idempotent even when the model omits `idempotencyKey`. A second call for the same user, chat, label, payload, and fire time within three minutes reuses the scheduled reminder.
- A timer can be set without a web `chatId` (calls, meetings, and other unattended work). When it fires, the result is posted to the owner's linked channel. If there is no channel and no `chatId`, it is posted to the owner's latest chat.
- One-time and recurring callbacks both claim the timer (`scheduled` → `firing`) before the check runs. A QStash retry or duplicate delivery gets nothing back. After a recurring run the row returns to `scheduled` for the next cron tick. The fire instant is recorded in `deliveredFiredAt` so a retry cannot post the same result twice. A recurring row stuck in `firing` can be reclaimed after ten minutes.

## Daily check and proactive check-ins

[`lib/agent-runs/daily-check.ts`](../lib/agent-runs/daily-check.ts) reviews tasks and connected apps, then messages the owner. Step cap: 16. Before the model pass, [`runConnectedAppSweeps`](../lib/agent-runs/app-sweeps.ts) reads every connected toolkit. Hand-tuned sweeps cover the common apps; every other toolkit uses a cached category plan. See [check-in-app-sweeps.md](check-in-app-sweeps.md). The daily check can read the calendar, tasks, memory, and knowledge, and it can update a task or memory file. Connected apps stay read-only. High-impact actions are queued and never run, including when the owner's approval mode is `auto`. Tools go through `gateBackgroundTools`. If nothing needs attention, the check-in still sends one all-clear line and one concrete suggestion.

The QStash tick is hourly (`0 * * * *`). The same tick also deletes stale guest accounts once a day. See [bot-protection.md](bot-protection.md). Startup registers the schedule; each tick does not list QStash schedules again. Registration uses a stable schedule id per path (`yed-api-agent-daily-check` and the same pattern for the other ticks) and deletes any extra schedule for that path, so a deploy race cannot leave two hourly ticks. An idle tick only queries which owners are due. The owner query keeps guests, owners with no check-in times, suspended owners, and owners whose local slot is outside the grace window out of the page. The route still applies the same timezone and 15-minute slot rules in code. A check-in claims the owner only while `lastCheckInAt` is still before the due slot, so an overlapping retry cannot run the same slot twice. Skills, tools, and the model load when a check-in actually starts. Check-in times stay on a 15-minute grid; a slot is still run if the next hourly tick falls within 75 minutes.

Users can set check-in times and days. Settings tools: `lib/proactive/tools.ts`.

Create the QStash schedule once per deployment:

```bash
pnpm exec tsx --conditions=react-server scripts/schedule-daily-check.ts
```

`PUBLIC_API_BASE_URL` must be an `https://` origin. With the optional Railway split, daily-check callbacks use `QSTASH_WORKER_BASE_URL` when that variable is set.

Daily-check policy blocks a fixed set of high-impact actions (`DAILY_CHECK_BLOCKED` in `lib/policy/rules.ts`).

When a check-in pass throws, the hourly route logs a truncated error name, message, code, and cause. Shown-item keys are deduplicated before they are written, so a repeated subject in one batch does not fail the insert.

Owner notices from a check-in, the Monday week-in-review, follow-up digests, reply notices, and approval reminders carry a `dedupeKey` on `OwnerNotice`. The first sender claims that key; a retry or overlapping run sees the claim and does not post again. Commitment reminders are covered separately: the chase path claims the UTC hour on the commitment rows before sending, and restores that claim if delivery fails. Delivery still goes to the owner's preferred channel when one is set, otherwise to the latest chat.

## Memory maintain

Hourly QStash route: `app/api/agent/memory-maintain`. The tick runs at minute 0 with the other hourly jobs so Neon wakes once. Startup reconcile and `scripts/schedule-memory-maintain.ts` keep one schedule per path and replace the old `15 * * * *` tick. It backfills missing embeddings in small batches and extracts durable facts from idle conversations when the owner has automatic memory on. Extraction skips keys the owner or the agent already wrote. Each tick pages owners who have waited longest since their last extract cursor, and skips owners whose idle chats, meetings, and calls are already extracted. If embeddings remain, the route republishes itself after a short delay. Idle ticks return after cheap existence checks.

## Autopilot

Workbook autopilot cycles. [`lib/autopilot/run.ts`](../lib/autopilot/run.ts). Step cap: 20. Hourly QStash route: `app/api/agent/autopilot`. Tools: `lib/ai/tools/autopilot.ts`. The owner can pause, edit, or delete a goal from the Workbook. A status or lead update that matches no row returns 404.

Inbound stage prompts go through the decisions safety check when decisions are on.

## Missions

Long-running goals. See [missions-phase-0.md](missions-phase-0.md). The watchdog ticks hourly. The same tick also recovers stuck follow-ups; see [follow-through.md](follow-through.md). Watchdog schedule:

```bash
pnpm exec tsx --conditions=react-server scripts/schedule-mission-watchdog.ts
```

## Shared rules

- Unattended model: [models.md](models.md)
- Policy surfaces: [architecture.md](architecture.md)
- Approval modes: [decisions.md](decisions.md)
- Operations UI: `/operations`

## Tests

```bash
pnpm test:recipes
pnpm test:proactive
pnpm test:policy
pnpm test:qstash
```
