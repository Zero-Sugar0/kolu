<div align="center">
  <img alt="Yed logo" src="public/yed-logo.png" width="96">
  <h1>Yed</h1>
</div>

<p align="center">
    A proactive AI agent for business, built with Next.js and the AI SDK.
</p>

<p align="center">
  <a href="docs/README.md"><strong>Documentation</strong></a> ·
  <a href="#setup"><strong>Setup</strong></a> ·
  <a href="#architecture"><strong>Architecture</strong></a> ·
  <a href="#repository-map"><strong>Repository map</strong></a> ·
  <a href="#testing"><strong>Testing</strong></a>
</p>
<br/>

Yed is a business teammate. One chat remembers the company, and department agents do the work: research on the business's own records, lead finding and enrichment through catalog credits, coding on the agent's computer, and live calls and meetings.

The repository is `zester4/yed`. The product, package name, and UI are **Yed**.

Start with this README, then the [documentation index](docs/README.md). The decisions system that routes skills, triages events, and applies approval modes is documented in [docs/decisions.md](docs/decisions.md).

## Overview

Yed keeps business context across conversations and can carry approved work through. It distinguishes recommending an action from executing it, respects permissions and approval modes, and records important actions.

Departments (`lib/ai/subagents/departments.ts`):

- **Research** reads tasks, plans, the report, memory, and connected apps. It does not spend catalog credit and it does not use the computer, calls, or meetings.
- **Lead** finds people and companies. **Enrichment** fills in and verifies emails, phones, and profiles. Both use Forge and Reach credits.
- **Coding** runs the agent's computer: terminal, project files, processes, and the desktop.
- **Communication** places a named call and joins a meeting.
- **Sales**, **marketing**, and **support** are additional department fleets in the same registry.

Connected apps stay with the main agent. Composio searches the catalog and runs the action. See [docs/tools-and-composio.md](docs/tools-and-composio.md).

| Capability | Where it lives | Status |
| --- | --- | --- |
| Chat workspace and history | `app/(chat)`, `lib/workflows` | Available |
| Durable chat | `lib/workflows/chat-turn.ts` | On by default; `DURABLE_CHAT=0` opts out |
| Business memory and knowledge | `lib/business/memory-files.ts`, `lib/knowledge` | Available |
| Tasks, plans, workbook | `lib/business`, `/workbook` | Available |
| Skills | `.yed/skills`, `lib/skills` | Available |
| Decisions and approval modes | `lib/decisions` | Available; see [docs/decisions.md](docs/decisions.md) |
| Missions | `lib/missions`, `/missions` | Available; needs QStash |
| Events and recipes | `lib/agent-events`, `lib/recipes` | Available; needs Composio and QStash |
| Timers, daily check, autopilot | `lib/timers`, `lib/agent-runs`, `lib/autopilot` | Available; needs QStash |
| Connected apps | `lib/composio`, `lib/ai/tools/apps.ts` | Available when `COMPOSIO_API_KEY` is set. File handles and attachment staging: [docs/composio-files.md](docs/composio-files.md) |
| Computer | `lib/sandbox` | Available when a computer provider key is set |
| Calls and meetings | `lib/voice`, `lib/meetings` | Available when Twilio/Recall env is set |
| Follow-ups after meetings and calls | `lib/followups`, `/workbook?tab=followups` | Available; see [docs/follow-through.md](docs/follow-through.md) |
| Channels | `lib/channels` | Slack, Telegram, WhatsApp, iMessage |
| Billing | `lib/billing`, Polar | Available when Polar env is set |
| Owner dashboard | `/yed/admin` | `PLATFORM_OWNER_EMAIL` only |

## Setup

### Requirements

- Node.js 22 (CI uses Node 22)
- pnpm 12.17.0 (`packageManager` in `package.json`)
- PostgreSQL
- Redis, if you run channels
- The variables in [`.env.example`](.env.example)

### Local run

```bash
pnpm install
```

Copy `.env.example` to `.env.local` and fill in the values you need. At minimum for a local chat:

- `AUTH_SECRET`
- `POSTGRES_URL`
- `AI_GATEWAY_API_KEY` (or Vercel OIDC on Vercel)

Then:

```bash
pnpm db:migrate
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

`pnpm build` runs migrations, then `next build`. The configured database must be reachable. On Vercel and in production, a missing `POSTGRES_URL` fails the build instead of skipping migrations.

## Architecture

Yed is a Next.js App Router app. Model calls go through the Vercel AI Gateway. Application data lives in PostgreSQL via Drizzle.

```text
Browser / channels / webhooks
        │
        ▼
   proxy.ts  ── session, public webhook allowlist
        │
        ├── Chat ──────── durable Vercel Workflow (default) or inline stream
        ├── Events ────── QStash worker → durable event turn
        ├── Recipes ───── durable recipe turn
        ├── Missions ──── Upstash Workflow on QStash
        ├── Timers / daily check / autopilot ── QStash callbacks
        └── Voice bridge / Recall / Polar / Composio webhooks
```

Two workflow engines are in use:

- **Vercel Workflow** (`workflow`, `@ai-sdk/workflow`) for chat, event, and recipe turns.
- **Upstash Workflow** (`@upstash/workflow`) for missions only.

Shared kernel:

- Models: [`lib/ai/models.ts`](lib/ai/models.ts)
- Step budgets: [`lib/ai/budgets.ts`](lib/ai/budgets.ts)
- Tool pool: [`lib/ai/tool-pool.ts`](lib/ai/tool-pool.ts)
- Policy gates: [`lib/policy/gate.ts`](lib/policy/gate.ts)
- Decisions: [`lib/decisions/`](lib/decisions/)

Read [docs/architecture.md](docs/architecture.md) and [docs/agent-execution.md](docs/agent-execution.md) for the full picture.

### Durable chat

- Chat turns run as workflow runs by default. Set `DURABLE_CHAT=0` to use the inline path.
- Each model call and each tool call is a step with its own retries. The browser reconnects after the 300-second route limit.
- Stop cancels the run on the server.
- When decisions are on, payments, deletions, phone calls, meeting joins, and outbound sends wait or run according to the owner's approval mode. Other ordinary writes run. When decisions are off, purchases, `callPlace`, and memory deletion still wait. See [docs/decisions.md](docs/decisions.md).
- Agents can load a matching skill before acting. Skill tools stay available, and a missing skill never blocks a tool. See [docs/skills.md](docs/skills.md).
- `DURABLE_CHAT_MAX_STEPS` sets how many steps one turn may take (default 48).
- Durable chat checkpoints department (`delegate`) work across steps, so a long department task can resume after a step time limit.

### Computer

Yed provides a Computer for terminal, file, process, browser, and graphical-desktop work. Project files live on a durable volume under a per-user, per-workspace path. The Linux runtime can stop and start again; reusing the same workspace key reconnects to the same files.

Set `COMPUTER_PROVIDER_API_KEY` (or `DAYTONA_API_KEY`) and optionally `COMPUTER_VOLUME_NAME`. Persistent runtimes stop after 60 minutes without activity. Automatic deletion is disabled.

## Repository map

| Path | What it is |
| --- | --- |
| `app/(site)` | Marketing, pricing, legal pages |
| `app/(auth)` | Sign-in, register, invites, NextAuth |
| `app/(chat)` | Chat, workbook, apps, missions, meetings, settings, billing |
| `app/(calls)` | Calls page |
| `app/(ops)` | Operations page |
| `app/yed/admin` | Platform owner dashboard |
| `app/api` | Webhooks, agent callbacks, missions, voice, billing |
| `components/` | UI |
| `lib/ai` | Models, prompts, tools, sub-agents, tool pool |
| `lib/decisions` | Jev System 1 decisions and approval modes |
| `lib/workflows` | Durable chat, event, and recipe turns |
| `lib/missions` | Long-running missions |
| `lib/agent-events` | Composio trigger queue and worker |
| `lib/skills` | Runtime skill index (`generated.ts` is built, not hand-edited). Bodies load from `bodies.json`. |
| `.yed/skills` | Skill source files the agent loads |
| `lib/composio` | Connected-app errors and write verification |
| `lib/channels` | Slack, Telegram, WhatsApp, iMessage |
| `lib/voice` | Twilio calls and the Railway voice bridge |
| `lib/meetings` | Recall.ai meeting bots |
| `lib/db` | Schema, queries, migrations |
| `docs/` | Developer and operator documentation, including [docs/design-system.md](docs/design-system.md) |
| `scripts/` | Skill build and QStash schedule setup |
| `tests/` | Playwright end-to-end tests |

## Environment configuration

Copy [`.env.example`](.env.example). That file is the full list. Groups:

| Group | Examples | Needed for |
| --- | --- | --- |
| Core | `AUTH_SECRET`, `POSTGRES_URL`, `AI_GATEWAY_API_KEY` | Any local run |
| Public URL | `PUBLIC_API_BASE_URL`, `APP_URL` | Webhooks, email links, QStash |
| Redis | `REDIS_URL`, optional Upstash REST vars | Channels, guest rate limits |
| Decisions | `DECISIONS_ENABLED`, `DECISIONS_SHADOW_MODE`, `DECISION_MODEL`, `DECISION_TIMEOUT_MS` | Skill routing, triage, approval modes |
| Durable chat | `DURABLE_CHAT`, `DURABLE_CHAT_MAX_STEPS`, `UNATTENDED_CHAT_MODEL` | Chat and background loops |
| QStash | `QSTASH_TOKEN`, signing keys, optional `QSTASH_WORKER_BASE_URL`, optional `ACCOUNT_PURGE_ENABLED` | Timers, missions, events, daily check, closed-account purge |
| Apps | `COMPOSIO_API_KEY` | Connected apps and triggers |
| Catalogs | `FORGE_API_KEY`, `REACH_API_KEY` | Lead and enrichment tools |
| Computer | `COMPUTER_PROVIDER_API_KEY` or `DAYTONA_API_KEY` | Sandbox and desktop |
| Browser | `CHUSKYBROWSER_API_KEY` | Browser and purchase tools |
| Channels | Slack, Telegram, WhatsApp, Photon vars | Messaging channels |
| Voice | Twilio, `VOICE_BRIDGE_*`, `VOICE_ENCRYPTION_KEY`, optional `VOICE_QUEUE` | Calls |
| Email | `RESEND_API_KEY`, `EMAIL_FROM`, optional `LEGAL_CONTACT_EMAIL` | Auth mail and the public contact form |
| Meetings | `RECALL_API_KEY`, Recall webhook secrets, optional Calendar V2 OAuth | Meeting bots, scheduled join, optional calendar auto-join |
| Billing | Polar tokens and product IDs | Paid plans |
| Owner | `PLATFORM_OWNER_EMAIL` | `/yed/admin` |

Keep secrets in the environment. Never commit `.env.local`.

Decisions are **on** unless `DECISIONS_ENABLED` is `0` or `false`. Details: [docs/decisions.md](docs/decisions.md).

## Testing

Lint and typecheck:

```bash
pnpm check
pnpm exec tsc --noEmit
```

Unit tests are split by area. CI runs the list in [`.github/workflows/ci.yml`](.github/workflows/ci.yml). Useful commands:

```bash
pnpm test:decisions
pnpm test:workflows
pnpm test:missions
pnpm test:tools
pnpm test:golden
pnpm test:agent-context
pnpm test:policy
pnpm test:composio
pnpm test:channels
pnpm exec playwright test tests/e2e/chat-path.test.ts
pnpm test:voice
pnpm test:meetings
pnpm test:billing
```

Playwright:

```bash
pnpm test
```

`pnpm test` starts from `playwright.config.ts` and uses `PLAYWRIGHT_BASE_URL` when set. Many database tests skip when `POSTGRES_URL` is unset.

After changing a skill under `.yed/skills`, rebuild the catalog:

```bash
pnpm exec tsx scripts/build-skills.ts
```

## Deployment

The app is a Next.js project (`vercel.json`). `pnpm build` applies Drizzle migrations, then builds.

On each deployment that should run background work:

1. Set `PUBLIC_API_BASE_URL` and QStash variables. To run QStash HTTP work on Railway, also set `QSTASH_WORKER_BASE_URL` on both Vercel and Railway. See [docs/deployment.md](docs/deployment.md).
2. Create the daily-check schedule once:

```bash
pnpm exec tsx --conditions=react-server scripts/schedule-daily-check.ts
```

3. Create the mission watchdog schedule once:

```bash
pnpm exec tsx --conditions=react-server scripts/schedule-mission-watchdog.ts
```

4. Create the memory-maintain schedule once:

```bash
pnpm exec tsx --conditions=react-server scripts/schedule-memory-maintain.ts
```

Channel, voice, meeting, and Polar setup live in the operator docs linked from [docs/README.md](docs/README.md).

## Documentation

The [documentation index](docs/README.md) lists current guides, operator runbooks, and historical plans. The 29–30 December 2026 batch is summarized in [docs/changes-2026-12-29-30.md](docs/changes-2026-12-29-30.md).

When you add or change a feature, update the matching doc in the same change. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

- Keep secrets in environment variables.
- Apply per-user authorization to every business-data operation.
- Guest sessions are created only on a real action. BotID, per-IP caps, and stale-guest cleanup are in [docs/bot-protection.md](docs/bot-protection.md).
- Verify signed QStash, Composio, Recall, Polar, and channel webhooks.
- Make retryable operations idempotent.
- Do not send provider credentials to the model or the browser.
- Browser headers, rate limits, and webhook replay checks are in [docs/security.md](docs/security.md).
