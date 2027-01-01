# Events

Composio triggers become durable agent runs. The owner connects an app, Yed subscribes to triggers, and inbound events are stored, queued, and handled.

## Flow

1. Composio posts to `app/api/webhooks/composio`. If matching a mail reply to a contact fails, the webhook returns 500 so Composio retries. The event insert stays idempotent.
2. [`lib/agent-events/service.ts`](../lib/agent-events/service.ts) stores the event and publishes a QStash job.
3. `POST /api/agent/event` claims the row. A live `processing` row is not requeued until the two-hour claim window has passed. If a duplicate delivery finds the durable run still alive, the claim attempt is undone.
4. [`triageEvent`](../lib/decisions/event-triage.ts) may halt a high-confidence ignore, spam, FYI, low-value, or injection event. An urgent event is never skipped as FYI. See [decisions.md](decisions.md).
5. Otherwise the route reserves a monthly automation unit and starts `durableEventTurn`.
6. The turn uses the unattended model, the tool pool, and `findTools`. It stops on the step cap or a stall. Unfinished work can hand off to a mission.
7. Matching recipes can also start from the same trigger (`dispatchTriggerRecipes`).

## Limits

| Constant | Value | Where |
| --- | --- | --- |
| `MAX_EVENT_ATTEMPTS` | 5 | `lib/agent-events/service.ts` |
| `SWEEP_AFTER_MS` | 10 minutes | same |
| `STALE_PROCESSING_MS` | 2 hours | same |
| Event route stale claim | 2 hours | `app/api/agent/event/route.ts` |
| Event payload cap | 8,000 characters | same |
| `EVENT_MAX_STEPS` | 40 | `lib/ai/budgets.ts` |

Monthly automation allowances are in `lib/billing/allowances.ts`.

## Policy

Event tools go through `gateEventTool` and the shared background gate. When decisions are on, the owner's approval mode decides payments, deletions, calls, meeting joins, and outbound sends. `approve_for_me` cannot lift a critical action. `auto` can run those actions when the injection guard is clear, and holds them when the check is uncertain. When decisions are off, the previous event policy applies. The event JSON is passed as a user message and framed as untrusted data.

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

Operations retry accepts `failed` and `halted` events, and a `processing` event only after the two-hour claim window. A live run is left alone.
