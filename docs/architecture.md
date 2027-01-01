# Architecture

Yed is a Next.js 16 App Router application. The UI talks to route handlers. Those handlers call shared libraries under `lib/`. PostgreSQL is the source of truth. Redis holds channel state. Model calls go through the Vercel AI Gateway.

## Request gate

[`proxy.ts`](../proxy.ts) is the request gate. Pages without a session render without creating a guest. API routes without a session return 401, except read-only chat setup routes and `POST /api/auth/guest`. See [bot-protection.md](bot-protection.md). A guest session is not enough for member APIs: those handlers reject `session.user.type === "guest"`. Public exceptions include signed webhooks, the voice bridge, file share links, meeting tool callbacks, and `/hold-music.wav` so Twilio can fetch queue hold audio. The webhook allowlist is [`lib/auth/public-webhook-routes.ts`](../lib/auth/public-webhook-routes.ts) and includes `/api/voice/hold`. The matcher excludes `/.well-known/workflow/` so Vercel Workflow can read its own request body, and it excludes `/brand/`, `/landing/`, and `/product/` so static assets still load for crawlers and headless clients. The proxy also repeats the browser security headers. See [security.md](security.md).

`GET /ping` returns `pong`.

## Runtimes

| Runtime | Used for | Code |
| --- | --- | --- |
| Inline `streamText` | Chat when `DURABLE_CHAT=0`; some legacy channel turns | `app/(chat)/api/chat/route.ts`, `lib/channels/bot.ts` |
| Vercel Workflow | Durable chat, event turns, recipe turns | `lib/workflows/` |
| Upstash Workflow (QStash) | Missions | `lib/missions/workflow.ts`, `POST /api/workflows/missions` |
| QStash HTTP callbacks | Timers, daily check, recipes tick, autopilot, mission watchdog, Recall worker, extra-number billing | `app/api/agent/*`, `app/api/missions/watchdog` |

Optional split: set `QSTASH_WORKER_BASE_URL` to a Railway deployment of this app. Pure QStash HTTP work and Upstash Workflow missions run there. Chat, event turns, and recipe turns stay on Vercel Workflow. Details: [deployment.md](deployment.md).

Chat and missions intentionally use different workflow engines. See [`lib/missions/signals.ts`](../lib/missions/signals.ts).

## Agent surfaces

| Surface | Entry | Model |
| --- | --- | --- |
| Web chat | `POST` chat route | User-selected model from `lib/ai/models.ts` |
| Channels | Provider webhooks → `lib/channels/bot.ts` | Unattended model |
| Events | `POST /api/agent/event` | Unattended model |
| Recipes | `lib/recipes/runner.ts` | Unattended model |
| Timers | `POST /api/agent/callback` | Unattended model |
| Daily check | `POST /api/agent/daily-check` | Unattended model |
| Autopilot | `POST /api/agent/autopilot` | Unattended model |
| Missions | `POST /api/workflows/missions` | Model stored on the mission |
| Voice | Railway bridge → `/api/voice/bridge/*` | Deepgram-managed brain on the call |
| Meetings | Recall webhooks and `/api/meetings/tools/*` | Meeting agent prompt |
| Follow-ups | `POST /api/agent/followup` after a meeting or call ends | Unattended model |

Unattended model: `unattendedModelId()` in [`lib/ai/models.ts`](../lib/ai/models.ts). Default `openai/gpt-6-luna`. Override with `UNATTENDED_CHAT_MODEL` when that id is in the registry.

## Shared pieces

- **Doctrine and context.** [`lib/ai/doctrine.ts`](../lib/ai/doctrine.ts), [`lib/ai/agent-context.ts`](../lib/ai/agent-context.ts). Prompt cache layout puts the static prefix first and geo, memory file list, and current time last.
- **Tools.** Full registry in `lib/ai/chat-tools.ts`. Active set limited by [`lib/ai/tool-pool.ts`](../lib/ai/tool-pool.ts).
- **Skills.** Index in `lib/skills/generated.ts`. Bodies load from `lib/skills/bodies.json` at runtime. Optional Jev pre-load in `lib/decisions/skill-router.ts`.
- **Policy.** [`lib/policy/gate.ts`](../lib/policy/gate.ts) wraps background tools. Surfaces: `autopilot`, `channel`, `daily-check`, `event`, `mission`, `recipe`, `timer`.
- **Decisions.** [`docs/decisions.md`](decisions.md).
- **Credits.** [`lib/billing/credits.ts`](../lib/billing/credits.ts). Durable steps check before and charge after.
- **Loop guard.** [`lib/ai/loop-guard.ts`](../lib/ai/loop-guard.ts) distinguishes finished, step-cap, and stall. Cap and stall replies checkpoint what was done.

## Data

Schema: [`lib/db/schema.ts`](../lib/db/schema.ts). Migrations: [`lib/db/migrations/`](../lib/db/migrations/). Latest on this tree: `0100` (`closed_nekra`). See [database.md](database.md).

Workspace identity: `session.user.id` is the workspace owner used for data scope. `session.user.actorId` is the signed-in account. See [auth-and-workspaces.md](auth-and-workspaces.md).

## External services

| Service | Role | Env |
| --- | --- | --- |
| Vercel AI Gateway | Chat models, transcription, Decisions API | `AI_GATEWAY_API_KEY` |
| Composio | Connected apps and triggers | `COMPOSIO_API_KEY` |
| Forge / Reach | Lead and enrichment catalogs | `FORGE_API_KEY`, `REACH_API_KEY` |
| Daytona | Computer runtime | `COMPUTER_PROVIDER_API_KEY` or `DAYTONA_API_KEY` |
| chuskybrowser | Browser and purchase tools | `CHUSKYBROWSER_API_KEY` |
| QStash | Schedules and mission workflows | `QSTASH_TOKEN` and signing keys |
| Recall.ai | Meeting bots, Calendar V2, recordings | `RECALL_API_KEY`, optional calendar OAuth |
| Twilio + Railway bridge | Voice | `TWILIO_*`, `VOICE_BRIDGE_*` |
| Polar | Subscriptions | Polar tokens and product IDs |
| Resend | Auth and contact-form email | `RESEND_API_KEY`, `EMAIL_FROM`, `LEGAL_CONTACT_EMAIL` |
| Vercel Blob | Uploads, channel files, voice audio | Blob integration / `BLOB_READ_WRITE_TOKEN` |
