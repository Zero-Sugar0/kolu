# Check-in connected-app sweeps

Hourly check-ins look at internal work and at every connected Composio toolkit. Start with [`lib/agent-runs/daily-check.ts`](../lib/agent-runs/daily-check.ts), then [`lib/agent-runs/app-sweeps.ts`](../lib/agent-runs/app-sweeps.ts).

## Where to start

| Area | Code |
| --- | --- |
| Check-in review | `lib/agent-runs/daily-check.ts` |
| Sweep runner | `lib/agent-runs/app-sweeps.ts` |
| Category playbooks | `lib/agent-runs/app-sweep-playbooks.ts` |
| Plan build and validation | `lib/agent-runs/app-sweep-plan.ts` |
| Hand-tuned overrides | `lib/agent-runs/app-sweep-overrides.ts` |
| Plan cache | `lib/agent-runs/app-sweep-cache.ts`, table `AppSweepPlan` |

## What was built

A check-in now sweeps every connected toolkit. Hand-tuned reads remain for Gmail, Outlook, Google Calendar, Linear, Trello, Asana, ClickUp, Jira, Todoist, GitHub, HubSpot, Stripe, QuickBooks and Xero. Every other toolkit uses the generic path.

The generic path classifies the toolkit from Composio categories, or from the slug when metadata is missing. A category playbook says what usually needs attention. The planner keeps only read-only list or search tools, fills filter args from the live schema, and caches the plan per toolkit. Plans refresh weekly or when the tool list changes. A plan that fails three times is blocked for a day, then regenerated.

Findings use subjects such as `app:gmail:thread:<id>:unanswered`. Anything shown in the last day is not repeated. The review prompt offers to handle each item and raises `approvalRequest` for sends, payments and changes. If nothing needs attention, the check-in sends one all-clear line and one concrete suggestion, at most once per slot, and does not repeat the same suggestion for four days.

## How it works

1. Load connected toolkit slugs.
2. Run the override sweep when one exists; otherwise load or build a cached plan.
3. Execute plan steps as direct read-only Composio calls, with an 8 second call timeout and a 40 second overall budget.
4. Merge findings with internal attention, rank by urgency, and cap the list.
5. One model pass writes the owner message.

Approvals still go through [`lib/decisions/unified.ts`](../lib/decisions/unified.ts). The daily check never sends or changes an app on its own.

## Add a playbook entry

Edit `CATEGORY_PLAYBOOKS` in `lib/agent-runs/app-sweep-playbooks.ts`. Add aliases for the Composio category names, slug hints, waiting statuses, and the proposed action. No new sweep code is required for a new app in an existing category.

## Tests

```bash
pnpm test:proactive
pnpm exec tsx --conditions=react-server --test lib/agent-runs/app-sweep-rules.test.ts lib/agent-runs/app-sweep-plan.test.ts lib/agent-runs/app-sweeps.test.ts
```
