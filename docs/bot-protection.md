# Bot protection

Unauthenticated visits used to create a guest `User` row on every page GET. Crawlers filled the free-tier Neon database. Guest creation is now lazy, and expensive unauthenticated actions are checked before they write.

## Lazy guests

[`proxy.ts`](../proxy.ts) no longer redirects anonymous page visits to `/api/auth/guest`. The landing page, public pages, login, register, and the empty chat render with no session and no database write.

A guest session is created only when the visitor takes an action that needs a user:

- sending the first chat message
- uploading a chat attachment

The browser calls `POST /api/auth/guest`. `GET /api/auth/guest` never inserts a user. Login, register, and chat history for signed-in accounts are unchanged. Signed-out visitors see the guest model list so the first message is not refused.

Read-only APIs the empty chat needs without a session: `GET /api/models` and `GET /api/billing/topup`.

## User-agent filter

`proxy.ts` rejects obvious bots on non-public pages (empty user agent, `curl`, scripted HTTP clients, generic crawlers). Public pages stay open so link-preview fetchers such as Slack, Twitter, Facebook, LinkedIn, Discord, WhatsApp, and Telegram can unfurl `/`, `/pricing`, `/contact`, and the legal pages.

## Vercel BotID

The `botid` package is already wrapped in [`next.config.ts`](../next.config.ts). [`instrumentation-client.ts`](../instrumentation-client.ts) calls `initBotId` for:

- `POST /api/chat`
- `POST /api/auth/guest`
- `POST /contact` (the contact server action)

Those handlers call `checkBotId()` through [`lib/botid.ts`](../lib/botid.ts). In development and test, BotID returns human, so local work and CI are not blocked. A thrown check is treated as human so a BotID outage does not take chat down.

### Dashboard

On the Vercel project:

1. Open **Firewall**.
2. Open **Rules**.
3. Enable **Vercel BotID Deep Analysis** if the plan includes it (Pro or Enterprise). Basic BotID still runs without Deep Analysis.

BotID uses the deployment's OIDC token. No extra BotID secret is required. Direct `curl` to a protected route is blocked in production; test from a real page.

## Rate limits

Per-IP caps live in [`lib/constants.ts`](../lib/constants.ts):

| Constant | Default | What it limits |
| --- | --- | --- |
| `GUEST_CREATE_PER_IP_PER_DAY` | 3 per 24 hours | `POST /api/auth/guest` |
| `GUEST_CHAT_MESSAGES_PER_IP_PER_DAY` | 20 | Guest `POST /api/chat` |

The existing guest account cap of 5 messages per hour is unchanged. A refused request returns **429**.

Guest creation and guest chat call the shared [`lib/ratelimit.ts`](../lib/ratelimit.ts) helper from the security hardening work. Prefixes stay separate from login, register, and contact. See [security.md](security.md).

The CSP in [`lib/security/headers.ts`](../lib/security/headers.ts) allows BotID's same-origin challenge rewrite and `https://api.vercel.com` for script and connect.

## Stale guest cleanup

Guests with no activity for `STALE_GUEST_IDLE_DAYS` (7), no plan, and no billing rows are deleted with their dependent rows. Non-guest accounts are never selected. The job reads foreign keys from `information_schema` and deletes in batches (`STALE_GUEST_CLEANUP_BATCH`).

It runs from the existing hourly daily-check tick (`0 * * * *`). Do not add a second QStash schedule. After a successful pass, Redis stores the UTC day so later ticks that day exit after a cheap check. Without Redis, only the 00:00 UTC tick does the work.

## Environment

| Variable | Needed for |
| --- | --- |
| `REDIS_URL` | Rate limits, cleanup day stamp, channels. CI sets this so those paths run against Redis. Tests that open a Redis client close it afterwards, because an open socket keeps `tsx --test` from exiting. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional. Used first when set |
| `AUTH_SECRET` | Sessions |
| Vercel OIDC | BotID in production (automatic on Vercel) |

See [`.env.example`](../.env.example).
