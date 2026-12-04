# Autonomy: departments, triggers and the daily report

Status: proposal for review. Trigger intake (section 2, read-only version) is built in the trigger-intake PR. The rest is still a proposal.

## Where things stand

- **Sub-agents are read-only.** Every specialist in `lib/ai/subagents/departments.ts` says it "cannot change any data", and Composio change requests are refused. There is no computer or sandbox specialist, so the agent cannot do hands-on work through a department.
- **Composio triggers are not acted on.** `app/api/webhooks/composio/route.ts` checks the signature and returns `202 { received: true }`. The event is not stored and nothing runs. Trigger setup in `lib/app-events.ts` only lists and creates triggers.
- **No daily report is scheduled.** `lib/business/report.ts` can build a report, but nothing runs it on a schedule. Recurring checks exist (`timerSet` with a cron, `lib/timers/service.ts`), but the user has to ask for one.
- **Check-ins reach the chat only as a saved message.** `app/api/agent/callback/route.ts` writes the result to the chat row. A user who has the chat open does not see it until the page reloads.
- **Stop is cooperative.** `run.cancel()` takes effect between steps. A tool call that is already running finishes first.

## Proposed changes

### 1. An operations department with a computer specialist

- Add an `operations` department. Its specialists can use the sandbox and computer tools, with no folder restriction, because the sandbox is the agent's own machine.
- Write actions are allowed by default. Each Composio or outside action is classed:
  - **Act:** reversible or internal work (create a task, write a file, run a check). Runs without asking.
  - **Confirm:** actions that send or spend (email, messages, purchases, calls). Runs only with a matching user rule. Otherwise the run halts and reports what it wanted to do.
- The manager keeps the rule that every claim in a final answer must match a tool result.

### 2. Triggers handled by the agent

- The webhook stores each verified event in a new `agent_event` table, keyed by `webhook-id` so a retry is ignored.
- A stored event starts an agent run (a workflow run, so it is durable) with the trigger payload and the user's rules.
- The run either acts (Act class) or halts and posts a question to the user's chat (Confirm class or unclear).
- Every action is written to an action log: what ran, why, the result, and which event started it.

### 3. End-of-day report

- A recurring timer per user, on a cron in the user's time zone, builds a digest from the action log, halted runs, open tasks and timer results.
- The digest is posted to the user's chat and kept in the database, so it survives a reload.

### 4. Live updates

- Check-ins, halts and digests push to an open chat through the existing data-stream channel, so they appear without a reload.

### 5. Stop

- Each step checks the run's abort signal before it starts, and long tool calls take the signal too. This makes Stop take effect after the step in progress, not only between steps.
- Stop also cancels the run and clears any queued Confirm actions for it.

## Not in this proposal

- Phone calls (Twilio sub-accounts with Deepgram voice). Planned after the items above.
- Changes to purchase approval, which already requires the user's approval.

## Decisions needed

1. Which actions are Act and which are Confirm by default? The proposal above is a starting point.
2. Should a Confirm action halt the whole run, or only skip that one action?
3. What time zone and time should the end-of-day digest use by default?
4. Should trigger events be kept for how long, and who can read them?
