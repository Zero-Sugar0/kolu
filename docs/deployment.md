# Deployment

## Build

```bash
pnpm install --frozen-lockfile
pnpm build
```

`pnpm build` applies migrations, then runs `next build`. CI uses Node 22 and pnpm 12.17.0. Production and Vercel builds fail if `POSTGRES_URL` is missing, so migrations cannot be skipped silently.

`vercel.json` sets the framework to Next.js. `next.config.ts` wraps the app with BotID and Vercel Workflow.

## Required production env

See [`.env.example`](../.env.example). A production deploy that should run the full product needs:

- Core: `AUTH_SECRET`, `POSTGRES_URL`, `AI_GATEWAY_API_KEY`
- Public URL: `PUBLIC_API_BASE_URL`, `APP_URL`
- Redis if channels are on
- QStash token and signing keys for timers, missions, events, daily check, autopilot
- Feature keys for the surfaces you enable (Composio, computer, Recall, Twilio, Polar, channels)

Decisions use the same gateway key as chat. They are on by default.

## One-time schedules

After `PUBLIC_API_BASE_URL` and `QSTASH_TOKEN` are set:

```bash
pnpm exec tsx --conditions=react-server scripts/schedule-daily-check.ts
pnpm exec tsx --conditions=react-server scripts/schedule-mission-watchdog.ts
```

Both scripts are idempotent: they report the existing schedule id if it is already there.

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

Polar sandbox webhooks cannot reach a preview that has Vercel Deployment Protection enabled. QStash and Composio need a public HTTPS URL.

## Health

`GET /ping` returns `pong`.
