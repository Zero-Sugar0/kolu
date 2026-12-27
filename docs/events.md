# Events

Composio triggers become durable agent runs. The owner connects an app, Yed subscribes to triggers, and inbound events are stored, queued, and handled.

## Flow

1. Composio posts to `app/api/webhooks/composio`.
2. [`lib/agent-events/service.ts`](../lib/agent-events/service.ts) stores the event and publishes a QStash job.
3. `POST /api/agent/event` claims the row.
4. [`triageEvent`](../lib/decisions/event-triage.ts) may halt a high-confidence ignore, spam, FYI, or injection event. See [decisions.md](decisions.md).
5. Otherwise the route reserves a monthly automation unit and starts `durableEventTurn`.
6. The turn uses the unattended model, the tool pool, and `findTools`. Unfinished work can hand off to a mission.
7. Matching recipes can also start from the same trigger (`dispatchTriggerRecipes`).

## Limits

| Constant | Value | Where |
| --- | --- | --- |
| `MAX_EVENT_ATTEMPTS` | 5 | `lib/agent-events/service.ts` |
| `SWEEP_AFTER_MS` | 10 minutes | same |
| `STALE_PROCESSING_MS` | 20 minutes | same |
| Event route stale claim | 2 hours | `app/api/agent/event/route.ts` |
| Event payload cap | 8,000 characters | same |
| `EVENT_MAX_STEPS` | 40 | `lib/ai/budgets.ts` |

Monthly automation allowances are in `lib/billing/allowances.ts`.

## Policy

Event tools go through `gateEventTool` and the shared background gate. When decisions are on, the owner's approval mode decides, including payments, deletions, calls, and meeting joins. `approve_for_me` cannot lift a critical action. `auto` can run those actions when the injection guard is clear. When decisions are off, the previous event policy applies.

## Env

- `COMPOSIO_API_KEY`
- `QSTASH_TOKEN` and signing keys
- `PUBLIC_API_BASE_URL` (event turns stay on this origin even when `QSTASH_WORKER_BASE_URL` is set, because they start Vercel Workflow)

## Tests

```bash
pnpm test:workflows
pnpm test:decisions
pnpm test:composio
```
