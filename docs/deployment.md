# Deployment

## Build

```bash
pnpm install --frozen-lockfile
pnpm build
```

`pnpm build` applies migrations, then runs `next build`. CI uses Node 22 and pnpm 12.17.0. Production and Vercel builds fail if `POSTGRES_URL` is missing, so migrations cannot be skipped silently.

`vercel.json` sets the framework to Next.js. `next.config.ts` wraps the app with BotID and Vercel Workflow. Enable BotID Deep Analysis in the Vercel Firewall rules if the plan includes it. See [bot-protection.md](bot-protection.md).

## Required production env

See [`.env.example`](../.env.example). A production deploy that should run the full product needs:

- Core: `AUTH_SECRET`, `POSTGRES_URL`, `AI_GATEWAY_API_KEY`
- Public URL: `PUBLIC_API_BASE_URL`, `APP_URL`
- Optional worker split: `QSTASH_WORKER_BASE_URL`
- Redis if channels are on
- QStash token and signing keys for timers, missions, events, daily check, autopilot
- `ACCOUNT_PURGE_ENABLED=true` only after you want the daily closed-account purge to delete data. Until then the `30 3 * * *` job is a dry run. See [payment/polar.md](payment/polar.md).
- Feature keys for the surfaces you enable (Composio, computer, Recall, Twilio, Polar, channels)

Decisions use the same gateway key as chat. They are on by default.

## Optional Vercel + Railway split

A single-host deploy should set `QSTASH_WORKER_BASE_URL` to the same public origin as `PUBLIC_API_BASE_URL`. If the worker URL is missing or invalid on Vercel or Railway, startup logs a warning and does **not** point worker schedules at the Vercel production origin. Preview deploys (`VERCEL_ENV` other than `production`) do not register or rewrite QStash schedules.

To run heavy QStash and Upstash Workflow work on Railway while the UI, live chat, and Vercel Workflow stay on Vercel:

1. Deploy the same repository to Railway. Build with `pnpm build` and start with `pnpm start`. Railway sets `PORT`. Use Node 22 and pnpm 12.17.0.
2. Give Railway the same `POSTGRES_URL`, Redis, QStash keys, `AI_GATEWAY_API_KEY`, and the other production secrets the worker routes need. `pnpm build` applies migrations, so `POSTGRES_URL` must be present at build time.
3. Set `PUBLIC_API_BASE_URL` on both deployments to the Vercel production origin.
4. Set `QSTASH_WORKER_BASE_URL` on both deployments to the Railway public HTTPS origin, with no trailing slash.
5. Redeploy both. Startup registers daily check, autopilot, watchdog, number billing, and the billing-charge retry sweep against `QSTASH_WORKER_BASE_URL`. The retry sweep runs at minute 0 (`0 * * * *`), with the other hourly ticks. The hourly recipe due-check also runs on the worker (`/api/agent/recipes-tick`). That tick lists due recipes and wakes Vercel `/api/agent/recipes` only when something is due. `start(durableRecipeRun)` stays on Vercel because it starts Vercel Workflow. Event jobs stay on Vercel because they start `durableEventTurn`.

QStash signs the public destination URL. On Railway, Next.js sits behind a reverse proxy, so `request.url` is `https://localhost:8080/...` (or `http://localhost:8080/...`). Every QStash and Upstash Workflow route verifies against the public URL instead: `x-forwarded-host` plus `x-forwarded-proto` when the host is public, otherwise `QSTASH_WORKER_BASE_URL`, `RAILWAY_PUBLIC_DOMAIN`, or `PUBLIC_API_BASE_URL`. Keep `QSTASH_WORKER_BASE_URL` equal to the Railway HTTPS origin QStash publishes to.

Railway does not need `@workflow/world-postgres`. Do not point provider webhooks (Slack, Telegram, Composio, Polar, Recall, Twilio) at Railway; those stay on `PUBLIC_API_BASE_URL`. Mission cycles on the worker still send Telegram notices, so redeploy Railway with the same commit as Vercel after a formatting or file-attachment change.

Health check: `GET /ping` returns `pong`.

## One-time schedules

After `PUBLIC_API_BASE_URL` and `QSTASH_TOKEN` are set. If `QSTASH_WORKER_BASE_URL` is set, the scripts register the daily-check and watchdog schedules against that worker origin:

```bash
pnpm exec tsx --conditions=react-server scripts/schedule-daily-check.ts
pnpm exec tsx --conditions=react-server scripts/schedule-mission-watchdog.ts
pnpm exec tsx --conditions=react-server scripts/schedule-memory-maintain.ts
```

These scripts are idempotent: they report the existing schedule id if it is already there. Startup uses the same reconcile path. Each tick is stored under a stable QStash schedule id derived from its path, and any extra schedule for that path is deleted. Memory maintain uses cron `0 * * * *`; reconcile replaces a leftover `15 * * * *` schedule for that path. After this change deploys, the next production boot (or a re-run of the scripts above) replaces leftover random-id schedules. If two copies of the same tick are still listed in the QStash console, delete the extras and leave one schedule per path.

## Webhooks

Point each provider at the production origin:

| Provider | Path |
| --- | --- |
| Slack | `/api/webhooks/slack` |
| Telegram | `/api/webhooks/telegram` |
| WhatsApp | `/api/webhooks/whatsapp` |
| Photon | `/api/webhooks/photon` |
| Composio | `/api/webhooks/composio` |
| Recall | `/api/webhooks/recall` |
| Polar | `/api/webhooks/polar` |

Operator steps: [channel-integrations.md](channel-integrations.md), [whatsapp.md](whatsapp.md), [imessage-photon.md](imessage-photon.md), [meetings-recall-setup.md](meetings-recall-setup.md), [payment/polar.md](payment/polar.md), [voice-calls.md](voice-calls.md).

## Preview notes

`vercel.json` deploys `main` only. Other branches do not get a Vercel preview from this project. Preview deploys, when they exist, do not register or rewrite QStash schedules. Polar sandbox webhooks cannot reach a preview that has Vercel Deployment Protection enabled. QStash and Composio need a public HTTPS URL.

## Health

`GET /ping` returns `pong`.
