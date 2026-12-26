<div align="center">
  <img alt="Yed logo" src="public/yed-logo.png" width="96">
  <h1>Yed</h1>
</div>

<p align="center">
    A proactive AI agent for business, built with Next.js and the AI SDK.
</p>

<p align="center">
  <a href="https://ai-sdk.dev/docs"><strong>AI SDK Docs</strong></a> ·
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#model-providers"><strong>Model Providers</strong></a> ·
  <a href="#running-locally"><strong>Running locally</strong></a>
</p>
<br/>

Yed is being built to help businesses think, plan, remember, research, and get work done—not just answer questions. It brings a business teammate together with persistent business context and practical tools, so conversations can turn into organised work and follow-through.

Yed's goal is to become an efficient, highly proactive, customised agent for each business: one that understands the organisation's context, helps people decide what to do next, and can carry approved work through reliably.

## Product vision

Most AI tools are useful in a single conversation but lose momentum when the conversation ends. Yed is designed around continuity.

This template uses the [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) to access multiple AI models through a unified interface. Models are configured in `lib/ai/models.ts` with per-model provider routing. The default is GPT-6 Luna; the free NVIDIA Nemotron model is for tests and titles. Other options include Moonshot, OpenAI, Google, Anthropic, and xAI.

Yed's intended capabilities include:

- **Understand the business.** Keep useful company facts, preferences, goals, and project context available across conversations.
- **Turn intent into action.** Break goals into plans, create actionable tasks, prioritise work, and track progress.
- **Stay ahead.** Support reminders, scheduled check-ins, overdue-work detection, and proactive follow-ups.
- **Research and report.** Gather and synthesise information, then turn findings and progress into clear reports and documents.
- **Work reliably.** Treat persistent data as the source of truth, make scheduled work durable, and keep an execution history that makes agent actions traceable.

Yed should be proactive without being unpredictable. It must distinguish between recommending an action and executing it, respect user permissions and autonomy settings, and make important actions understandable and auditable.

Yed is a proactive teammate for a business. One chat remembers the company, and a fleet of departments does the work: research on the business's own records, lead finding and enrichment through catalog credits, coding on the agent's computer, and live calls and meetings.

Departments:

- **Research** reads tasks, plans, the report, and memory. It does not spend catalog credit and it does not touch the computer or the phone.
- **Lead** finds people and companies. **Enrichment** fills in and verifies emails, phones, and profiles. Both use Forge and Reach. Those are credits, not extra subscriptions. Reach is 4,300+ endpoints. Forge picks the provider that can answer and falls back when one misses. The owner does not buy a separate data seat to use them.
- **Coding** runs the agent's computer: terminal, project files, processes, and the desktop. That machine is the agent's. It runs without asking. It does not spend the owner's money and it does not message their customers.
- **Communication** places a call to a person the task names, and joins a meeting to talk live while the owner is away. It hears the business conversation and speaks from the company's facts.

Connected apps (email, calendar, and the rest of the catalog) stay with the main agent. Composio searches for the action and runs it. The agent does not need a hand-written tool for every app.

## Core capabilities

The following describes the product direction. Items marked **In progress** or **Planned** are not claims that the complete capability is already available in the current production application.

| Capability | What it is intended to do | Status |
| --- | --- | --- |
| AI workspace | Conversational interface for working with AI models and tools | Available |
| Persistent conversations | Save and resume chat history | Available |
| Generated documents | Create and work with documents from a conversation | Available |
| Business memory | Save, retrieve, update, and forget business context | Available |
| Planning | Turn goals into structured plans and actionable steps | Available |
| Task management | Create, prioritise, update, and track tasks; overdue tasks are reviewed by the daily check | Available |
| Time intelligence | Current time, time-zone conversion, and date calculations | Available |
| Reminders | One-time and recurring timers that wake the agent and post the result to the chat. Needs QStash | Built; needs `QSTASH_TOKEN` configured |
| Research | Reads the business's own tasks, plans, report, and memory. No Forge or Reach | Available |
| Lead and enrichment | Finds people and companies, then fills in and verifies contact data through Forge and Reach credits | Available |
| Coding | Terminal, project files, and the desktop on the agent's computer. Runs without asking | Available |
| Calls | Places a call to a named person and reports the outcome | Available |
| Meetings | Joins a meeting and participates live, using the business's facts | Available |
| Connected apps | Composio searches the app catalog and runs the action the request needs | Available |
| Proactive agent | Scheduled check-ins, follow-ups, and approved multi-step workflows | Partly built; needs `QSTASH_TOKEN` configured. Multi-step workflows are planned |
| Reporting | Business status report (open, overdue and finished tasks, active plans) | Available |
| Sub-agents | Department agents that work on a task and return a summary to the main chat | Available |
| Purchases | Shopping through the browser, with your approval before any payment | Built; approval flow needs a live test |
| Durable chat | Chat turns that keep running across restarts, and reconnect after a dropped connection | Available (on by default; `DURABLE_CHAT=0` opts out) |

<!--
## Deploy Your Own

You can deploy your own version of Yed to Vercel with one click:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/templates)
-->

Connected apps, including email and calendar, are used through Composio. The agent searches for the action instead of guessing a tool name.

### Computer and persistent workspaces

Yed provides a user-owned Computer for terminal, file, process, browser and graphical-desktop work. A workspace is separate from its runtime: project files are stored in a durable shared volume under a per-user, per-workspace subpath, while the Linux runtime can be stopped, archived, recovered or replaced. Reusing the same workspace key reconnects the agent to the same project files.

- **Persistent workspaces:** one reusable Computer per workspace key; files survive runtime replacement.
- **Restore points:** workspace archives are stored inside the durable workspace volume and can be restored without reverting unrelated users' data.
- **Process manager:** start, inspect, stop and read logs for long-running commands. Managed processes are restarted after a stopped or archived runtime is reactivated.
- **Computer use:** start a graphical desktop, navigate a browser, capture screenshots, click, type, press keys, scroll and inspect accessibility information.
- **Lifecycle:** persistent runtimes automatically stop after 60 minutes without activity and can be started again; automatic deletion is disabled so idle cleanup cannot delete user work.

The coding department and the main agent use this computer without asking. It is the agent's machine. Card payments and deleting the owner's records still wait for the owner. Catalog lookups spend included credit inside a cost cap. They do not ask every time, and they do not require a second subscription.

Set `COMPUTER_PROVIDER_API_KEY` (or `DAYTONA_API_KEY`, which is used when the first is missing) and optionally `COMPUTER_VOLUME_NAME` in the server environment. Apply the database migration with `pnpm db:migrate` before enabling the new tools. Provider credentials must never be sent to the model or browser client. Existing legacy sandboxes without a persistent volume remain marked as legacy; create a new Computer workspace to use durable storage.

## Reliability and architecture

Yed is intended to combine responsive conversational interaction with durable execution:

- **AI orchestration:** the AI SDK coordinates model responses and tool calls.
- **Model access:** Vercel AI Gateway provides a unified interface to supported models. The configured model catalogue and provider routing live in `lib/ai/models.ts`.
- **Application data:** PostgreSQL, accessed through Drizzle ORM, stores application data. Persistent business records are intended to remain the source of truth.
- **Durable scheduling:** QStash delivers one-time timers and recurring checks when `QSTASH_TOKEN` is set. A timer that cannot be scheduled is marked failed, not left waiting.
- **Long-running work:** chat turns can run as Vercel Workflow runs (see [Durable chat](#durable-chat-preview)). Missions run on QStash and keep going between chats.
- **Catalogs:** Forge and Reach bill included credits. Reach exposes 4,300+ endpoints. Neither one is a subscription the owner has to buy beside Yed.

The reliability design includes per-user data ownership, idempotent handling of repeated deliveries, permission-aware execution, and traceable workflow status. The daily check and missions run when the owner is not in the chat.

### Durable chat

- Chat turns run as workflow runs by default. Set `DURABLE_CHAT=0` to opt out and use the inline path.
- Each model call and each tool call is a step with its own retries, so a turn can survive a redeploy, and the browser reconnects to a running turn after the 300-second route limit.
- Stop cancels the run on the server, not only in the browser.
- Purchases wait for your approval. The run stops at the request, and your answer starts a new turn.
- `DURABLE_CHAT_MAX_STEPS` sets how many steps one turn may take (default 48).
- Limits: sub-agent work runs inside one step, so a long sub-agent task may hit the step time limit. Title and status updates are not resent on reconnect.

## Technology

- [Next.js](https://nextjs.org/) App Router and React
- [AI SDK](https://ai-sdk.dev/docs/introduction) for model and tool orchestration
- [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) for model access
- [PostgreSQL](https://www.postgresql.org/) and [Drizzle ORM](https://orm.drizzle.team/) for persistence
- [Tailwind CSS](https://tailwindcss.com/) and [shadcn/ui](https://ui.shadcn.com/) for the interface
- Authentication and file storage integrations configured by the application

## Model providers

Yed uses Vercel AI Gateway to access the models configured in `lib/ai/models.ts`. The available model list can change as the catalogue and provider availability evolve. Provider routing and model-specific options are configured in code; a model appearing in the picker does not by itself guarantee that the upstream provider is currently available or correctly configured.

For non-Vercel deployments, configure `AI_GATEWAY_API_KEY` as required by your AI Gateway setup. On Vercel, the application may use the platform's supported authentication flow.

## Running locally

You will need to use the environment variables [defined in `.env.example`](.env.example) to run Yed. It's recommended you use [Vercel Environment Variables](https://vercel.com/docs/projects/environment-variables) for this, but a `.env` file is all that is necessary.

### Requirements

- Node.js version supported by the project
- pnpm
- A PostgreSQL database
- The environment variables required by `.env.example`

### Setup

```bash
pnpm install
```

Configure the environment variables in `.env.local`, then run the database migrations and start the development server:

```bash
pnpm db:migrate
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

Useful project scripts:

```bash
pnpm check
pnpm build
```

The build script runs database migrations before building. Ensure the configured database is reachable and the required environment variables are present before running it.

## Configuration and security

- Keep secrets in environment variables or your deployment's secret manager.
- Never commit `.env.local`, API keys, database credentials, or QStash signing keys.
- Apply per-user authorization checks to every business-data operation.
- Verify signed QStash requests before processing scheduled or workflow callbacks.
- Make retryable operations idempotent and record execution outcomes.

See `.env.example` for the environment variables currently documented by the repository. Timers need `QSTASH_TOKEN` and a public app URL for QStash callbacks. These are not yet listed in `.env.example`, so add them there before deploying timers.

## Project direction

Yed is evolving from an AI chat application into a persistent business agent. The priorities are useful business context, practical planning and task execution, dependable reminders, and proactive assistance that stays within clearly defined permissions.

The guiding principle is simple: **Yed should not only tell a business what could be done; it should help organise the work, follow through when authorised, and keep the business informed.**
