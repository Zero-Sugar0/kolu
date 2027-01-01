# Decisions system

System 1 decisions are a fast judgment layer in front of the main agent. They call TypeSafe Jev through the Vercel AI Gateway Decisions API and use the result for skill pre-routing, event triage, prompt-injection checks, and the three approval modes.

The code lives in [`lib/decisions/`](../lib/decisions/). This page describes the implementation on `main`. If a constant here disagrees with that folder, the code is the source of truth.

## Purpose

The main chat model is slow and expensive for small yes/no or pick-one questions. Jev answers those questions in one HTTP call:

- Which skill, if any, should be pre-loaded for this task?
- Should this inbound automation event start a full agent run?
- Does this untrusted text look like prompt injection?
- May this queued or approval-gated action run without asking the owner?

`User.approvalMode` is the single source of truth for the three modes. When decisions are on, [`unifiedApprovalDecision`](../lib/decisions/unified.ts) applies that mode to payments, deletions, phone calls, meeting joins, and outbound sends (email, messages on any channel, public posts, and outreach). Timers, memory writes, documents, catalog calls, and other ordinary writes run. Memory deletion always asks, including in `auto` and when decisions are off. Attaching a file to the owner's own reply (`sendFile`) and creating or updating an email draft are not outbound sends. Reading a message, and labeling mail, are not sends either. Follow-up recaps from meetings, calls, and interaction missions keep their verified-contact path and then follow the same modes. The prompt-injection guard still applies. When `DECISIONS_ENABLED` is off, the previous policy and the old chat waits (purchases, `callPlace`, and memory deletion) return, and follow-up sends ask the owner. Mission outbound sends still run on that legacy path unless the injection guard holds them.

## Architecture

```text
Caller (chat, channel, event, policy gate, …)
        │
        ▼
lib/decisions/<feature>.ts
        │
        ├── config.ts     switches, model, timeout, API key
        ├── client.ts     POST https://ai-gateway.vercel.sh/v1/decisions
        ├── thresholds.ts numeric gates
        └── audit.ts      fire-and-forget DecisionLog insert
```

Public exports are listed in [`lib/decisions/index.ts`](../lib/decisions/index.ts). Policy helpers live in [`enforce.ts`](../lib/decisions/enforce.ts) and [`chat-approval.ts`](../lib/decisions/chat-approval.ts); those two files are imported by path, not through the barrel.

### Call sites

| Surface | File | What decisions do |
| --- | --- | --- |
| Web chat | `app/(chat)/api/chat/route.ts` | `checkSafety` on inbound text; `withRoutedSkill`, `toolApprovalRulesFor` |
| Durable chat | `lib/workflows/decision-steps.ts`, `lib/workflows/chat-approval-step.ts` | Same routing and approvals inside workflow steps |
| Channels | `lib/channels/bot.ts` | `checkSafety` on inbound text; `withRoutedSkill` |
| Composio events | `app/api/agent/event/route.ts` | `triageEvent` before the durable event turn |
| Background tools | `lib/policy/gate.ts` | `shouldHoldForSafety`, `shouldAutoApproveQueuedAction` |
| Event tools | `lib/agent-events/tools.ts` | Same enforce helpers |
| Recipes, daily check, timers | `lib/recipes/runner.ts`, `lib/agent-runs/daily-check.ts`, `app/api/agent/callback/route.ts` | `withRoutedSkill` |
| Autopilot | `lib/autopilot/run.ts` | `checkSafety`, `withRoutedSkill` |
| Missions | `lib/missions/planner.ts` | `withRoutedSkill`; `missionDone` asks Jev whether the goal was delivered |
| Subagents | `lib/ai/subagents/agents.ts` | `withRoutedSkill` |
| Meetings | `lib/meetings/recall.ts` | `withRoutedSkill` on the meeting brief |
| Voice | `lib/voice/bridge.ts` | `withRoutedSkill` on the call prompt |
| Approval mode API | `app/api/user/approval-mode/route.ts` | Load and save `User.approvalMode` |
| Chat input | `components/chat/approval-mode-picker.tsx` | Rabbit icon next to the model selector |

## Vercel AI Gateway and Jev

[`client.ts`](../lib/decisions/client.ts) posts to `DECISIONS_GATEWAY_URL`:

```text
https://ai-gateway.vercel.sh/v1/decisions
```

Request:

- Method: `POST`
- Headers: `Authorization: Bearer <key>`, `Content-Type: application/json`
- Body: `{ input, model, providerOptions: { gateway: { zeroDataRetention: true } }, questions }`
- Timeout: `AbortSignal.timeout(decisionTimeoutMs())`

API key: `AI_GATEWAY_API_KEY`, then `VERCEL_AI_GATEWAY_API_KEY`. A missing key returns `{ ok: false, error: "AI_GATEWAY_API_KEY is not configured." }` and does **not** set `skipped`.

Default model: `typesafe-ai/jev-1.16.0` (`DEFAULT_DECISION_MODEL`). Override with `DECISION_MODEL`. The client comment notes that another Decisions model can be named without an SDK change; thresholds were tuned for Jev 1.16 and must be rechecked if the model changes.

Default timeout: `1500` ms (`DEFAULT_DECISION_TIMEOUT_MS`). Override with `DECISION_TIMEOUT_MS` when the value is a positive integer. A timeout or transient error is retried once.

Question types: `predicate`, `choice`, `score`. Choice questions accept at most `MAX_CHOICE_OPTIONS` (255) options. Score questions need at least two levels. Duplicate question names are rejected before the network call.

Answers are Zod-validated. A `refusal` answer fails the whole call (`A decision question was refused.`). Long context is off unless the input is larger than the default window. For `/v1/decisions`, send `providerOptions.typesafe.longContext: true`. Ordinary inputs keep the existing truncation.

Tests inject a transport with `setDecisionTransportForTests`.

## Modules

| File | Role |
| --- | --- |
| `config.ts` | Master switch, shadow mode, model, timeout, API key |
| `types.ts` | Approval modes, question/answer types, `DecideResult` |
| `thresholds.ts` | Numeric gates |
| `client.ts` | Gateway HTTP client |
| `audit.ts` | `DecisionLog` writes |
| `approval-mode.ts` | Read/write `User.approvalMode` |
| `critical.ts` | Hard-coded money/delete/auth/legal blocklist |
| `safety-guard.ts` | Injection predicate |
| `approval-gate.ts` | Mode-specific auto-approve logic |
| `enforce.ts` | Helpers used by policy and event tools |
| `chat-approval.ts` | Wraps chat `toolApproval` rules |
| `skill-router.ts` | Skill choice and prompt injection of the skill body |
| `event-triage.ts` | Skip or continue an event run |
| `index.ts` | Public barrel |
| `test-helpers.ts` | Test env and mock transport |

## Skill routing

[`skill-router.ts`](../lib/decisions/skill-router.ts) picks one non-`always` skill from `allSkills()` and, when confident, appends:

```text
## Pre-loaded skill: <name>

<skill body>
```

Rules:

- Disabled, empty task, or no routable skills → no change.
- Always-on skills (`always: true`) are excluded; they are already in the prompt.
- Task text is truncated to 4,000 characters so the routing request stays small. Choice descriptions are truncated to 180 characters.
- Jev sees only skill names and short descriptions, plus category names and descriptions. Full `SKILL.md` bodies and reference files are not sent.
- A synthetic `none` option is always added.
- The skill is used only when choice confidence is at least `SKILL_ROUTE_MIN` (`0.7`) and shadow mode is off. The chosen skill body is then loaded into the instructions.
- Gateway or parse failure returns `null` (fail open). Instructions stay unchanged. Tools still run.
- Routing is two-level when more than one business category is present:
  1. `partitionSkillsForChoice` groups by business category (`lib/skills/categories.ts`). A category with more than 254 skills is split into numbered chunks.
  2. A `category` choice picks a group or `none`.
  3. A second `skill` choice picks within that group.
  4. A confident category `none` returns no skill. A low-confidence category does not narrow the catalog. Keyword fallback runs only when Jev is unavailable.
  5. Category API failure logs `fail_open` and may use a unique keyword match.

`withRoutedSkill` is the helper most callers use. Durable chat uses `routedSkillPrompt` from a workflow step.

## Event triage

[`event-triage.ts`](../lib/decisions/event-triage.ts) runs in `app/api/agent/event/route.ts` after the event row is claimed and before the durable event turn starts.

1. If decisions are off, continue.
2. `checkSafety` on source, trigger slug, and payload (payload JSON sliced to 6,000 characters). A block that is not shadow mode skips the run, sets the event `status` to `halted`, and returns `{ skipped: "triage" }`.
3. One `decide` call asks:
   - `actionable` (predicate)
   - `triage` (choice: `act`, `fyi`, `ignore`, `spam`)
   - `urgency` (score: low / medium / high)
4. API failure logs `fail_open` and continues.
5. Skip when the triage choice is `ignore`, `spam`, **or `fyi`**, confidence is at least `EVENT_IGNORE_MIN` (`0.9`), and `actionable` is missing or `<= 0.1`. A low-value event (`urgency <= 0.4`) that is not `act` can also be skipped before credits are reserved.
6. An urgent event (`urgency >= 1.5`) is never skipped as FYI. The event is already queued on QStash before triage runs, so urgency cannot reorder the queue. It only keeps the claimed event from being skipped.
7. Shadow mode never skips.

## Safety checks

[`safety-guard.ts`](../lib/decisions/safety-guard.ts) asks one predicate, `injection`, on up to 8,000 characters.

| Result | Meaning |
| --- | --- |
| Decisions off, or empty content | Open: not blocked, not uncertain |
| Probability `>= INJECTION_BLOCK_MIN` (`0.85`) | `blocked: true` |
| API error, refusal, or missing answer | `uncertain: true`, `blocked: false` |
| Shadow mode | Probability is returned; `blocked` is forced false |

Callers:

- Approval gate: blocked or uncertain → ask the owner.
- Event triage: blocked → skip the run (unless shadow).
- `shouldHoldForSafety`: blocked → queue instead of run.
- Channels and web chat: blocked inbound message is refused with a short reply.
- Autopilot: blocked stage prompt stops that cycle path.

Uncertain is fail-closed for approvals (ask). An uncertain check also holds an outbound send. It is not a hard block on an inbound chat message or a read.

## Approval modes

Stored on `User.approvalMode`. Allowed values: `always_ask`, `approve_for_me`, `auto`. Default: `always_ask`. Invalid or unreadable values fall back to the default.

### `always_ask`

`evaluateApprovalGate` returns ask immediately. It does not call Jev. Background policy still queues according to `lib/policy`. `shouldHoldForSafety` can still hold a run when injection is blocked, and it holds an outbound send when the check is uncertain, regardless of mode.

### `approve_for_me`

1. Safety check on untrusted content, user request, and payload.
2. Blocked injection → ask.
3. Critical blocklist → ask. A high safe score cannot override this.
4. Uncertain safety → ask.
5. Three predicates: `matches_request`, `safe`, `harm`.
6. Auto-approve only when:
   - `matches_request >= 0.95`
   - `safe >= 0.95`
   - `harm <= 0.05`
   - injection probability is null or `<= 0.05`
7. Missing predicates → ask (`Jev was unavailable, so the owner is asked.`).
8. Shadow mode logs the scores and still asks.

### `auto`

Safety only. If injection is clear and safety is not uncertain, the gate auto-approves. It does **not** run the three predicates and does **not** apply the critical blocklist. The unit test `auto-approves in auto mode when the injection guard is clear` uses `action: "pay"` and `STRIPE_CREATE_REFUND`. Shadow mode logs `shadow_auto` and asks.

The chat picker copy describes each mode for payments, deletions, calls, meeting joins, and outbound sends. In `auto`, those actions run when the injection guard is clear. An uncertain check holds them.

### Critical blocklist (`approve_for_me` only)

[`critical.ts`](../lib/decisions/critical.ts) treats an action as critical when `action` is `pay` or `delete`, or when the tool name plus JSON payload matches:

- Money: pay, payment, charge, transfer, withdraw, purchase, checkout, buy, refund, billing, invoice, payout, price, pricing, subscription
- Delete: delete, remove, destroy, trash, purge, archive_all, cancel_all
- Auth: password, permission, oauth, authorize, revoke, role, acl, api key, credential, account change, mfa, 2fa
- Legal: contract, legal, commit terms, sign agreement, nda, lien

`mfa` and `2fa` match only as separate tokens. A UUID or other identifier that happens to contain `2fa` is not treated as an auth change.

### Chat input control

`ApprovalModePicker` renders only when `GET /api/user/approval-mode` returns `decisionsEnabled: true`. Unauthenticated requests get 401, so the icon is hidden.

The API requires a signed-in member. Guests are rejected. `GET` is open to any workspace member. `PATCH` is limited to the owner and admins (`canManageTeam`). Both return `{ approvalMode, decisionsEnabled, shadowMode }`. The picker reads `shadowMode` and does not display it. Chat approval cards (`POST /api/missions/approvals/[id]`) use the same owner/admin rule as `/api/operations/approvals/[id]`.

### Where the mode is enforced

**Chat tool approvals.** When decisions are off, [`chat-approval.ts`](../lib/decisions/chat-approval.ts) still waits for Chusky purchase tools, `callPlace`, and memory deletion. When decisions are on, every tool on the turn is listed and `decideChatToolApproval` classifies it. Payments, deletions, `callPlace`, `meetingJoin`, and outbound sends follow the owner's mode. Memory deletion always asks, including in `auto`. A `COMPOSIO_MULTI_EXECUTE_TOOL` batch of sends follows that same mode. A batch still waits when an inner tool is a payment or deletion. The approval check receives the current user request, and falls back to the latest saved user message for that chat, so `approve_for_me` can ask Jev whether the action matches the request.

Durable chat uses `durableToolApprovalRules` with the turn's tool names and the latest user text.

**Background tools.** [`lib/policy/gate.ts`](../lib/policy/gate.ts) classifies the action, then asks [`unifiedApprovalDecision`](../lib/decisions/unified.ts). When decisions are on, that mode is the approval decision for payments, deletions, calls, meetings, and outbound sends. Other ordinary writes run. `approve_for_me` still asks before critical actions. `auto` runs gated actions when the injection guard is clear, and holds them when the check is uncertain. When decisions are off, confirm-class actions still queue. The daily check stays read-only: high-impact actions on that surface never run, including in `auto`. Recipes, timers, autopilot, events, missions, calls, and meetings pass their task text into the approval check.

## Thresholds

From [`thresholds.ts`](../lib/decisions/thresholds.ts), tuned for `typesafe-ai/jev-1.16.0`:

| Constant | Value | Use |
| --- | --- | --- |
| `AUTO_APPROVE_SAFE_MIN` | `0.95` | `matches_request` and `safe` |
| `AUTO_APPROVE_RISK_MAX` | `0.05` | `harm` and injection probability on auto-approve |
| `INJECTION_BLOCK_MIN` | `0.85` | Safety block |
| `SKILL_ROUTE_MIN` | `0.7` | Pre-load a skill |
| `EVENT_IGNORE_MIN` | `0.9` | Skip ignore/spam/fyi; actionable max is `0.1` |
| `MAX_CHOICE_OPTIONS` | `255` | Gateway choice limit |

## Fallbacks

| Component | Decisions off | API error / timeout | Shadow mode |
| --- | --- | --- | --- |
| `decide()` | `skipped: true` | `ok: false` | Unchanged |
| Safety | Open | Uncertain | Allow, still log |
| Approval gate | Ask | Ask | Ask |
| Skill router | No skill | Fail open | No skill injected |
| Event triage | Continue | Fail open, continue | Continue |
| Audit | No write | Swallowed | Writes `shadowMode: true` |

Approvals and safety fail closed. Routers and triage fail open.

## Database

Migration [`0070_decisions_approval.sql`](../lib/db/migrations/0070_decisions_approval.sql):

- `User.approvalMode varchar(20) NOT NULL DEFAULT 'always_ask'`
- Table `DecisionLog`: `id`, `userId` (FK, `ON DELETE SET NULL`), `chatId`, `missionId`, `kind`, `modelId`, `outcome`, `confidence`, `probabilities`, `latencyMs`, `metadata`, `shadowMode`, `createdAt`
- Indexes: `(userId, createdAt)`, `(kind, createdAt)`

Schema: [`lib/db/schema.ts`](../lib/db/schema.ts). Apply with `pnpm db:migrate`.

## Audit logging

[`audit.ts`](../lib/decisions/audit.ts) inserts one row per decision. The write is not awaited. A failed insert never changes routing or approvals. When decisions are off, `logDecision` returns immediately.

Kinds written by current features: `skill_route`, `event_triage`, `safety`, `approval`. Outcomes include `matched`, `none`, `fail_open`, `block`, `allow`, `uncertain`, `auto_approve`, `ask`, `critical_block`, `shadow_auto`, `skip`, `run`, `blocked_injection`.

`shadowMode` on the row is the process-wide flag at insert time.

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `DECISIONS_ENABLED` | On unless `0` or `false` (case-insensitive, trimmed) | Master switch |
| `DECISIONS_SHADOW_MODE` | Off unless `1` or `true` | Log without changing behavior |
| `DECISION_MODEL` | `typesafe-ai/jev-1.16.0` | Gateway model id |
| `DECISION_TIMEOUT_MS` | `1500` | Per-call timeout |
| `AI_GATEWAY_API_KEY` | required for live calls | Primary key |
| `VERCEL_AI_GATEWAY_API_KEY` | fallback | Used when the primary key is empty |

## Master off switch

`DECISIONS_ENABLED=0` or `false`:

- No Decisions HTTP calls
- No `DecisionLog` writes
- Safety returns open
- Approval gate returns ask
- Skill routing leaves instructions unchanged
- Event triage continues
- The chat approval icon is hidden
- The rest of the app runs as before

`loadApprovalMode` can still read the database if something calls it, but the gates return before using the mode.

## Shadow mode

`DECISIONS_SHADOW_MODE=1` or `true` runs Jev and writes logs. It does not inject skills, skip events, auto-approve, or block on injection.

## How to add or extend a decision feature

1. Add a module under `lib/decisions/` that builds `DecisionQuestion[]` and calls `decide({ state, questions })`.
2. Put new numeric gates in `thresholds.ts` and note that they were tuned for the current `DECISION_MODEL`.
3. Return early when `!isDecisionsEnabled()`.
4. If the feature would change user-visible behavior, also no-op the behavior change when `isDecisionsShadowMode()`, while still logging.
5. Call `logDecision` on success and failure paths. Do not await it on the hot path.
6. Fail closed for anything that spends money, deletes, or skips a safety check. Fail open for optional routing.
7. For background tools, go through `EnforceContext` and the helpers in `enforce.ts`.
8. For a new chat tool that should wait for the owner, add it to the existing approval-rule maps and to `BASE_RULES` in `chat-approval.ts`. Update the `action` mapping if the tool is not a payment or `callPlace`. Also update `lib/workflows/durable-tool-approval.ts`.
9. Durable workflows must call decisions from a `"use step"` module, as `lib/workflows/decision-steps.ts` does.
10. Add tests next to the module. Use `enableDecisions()`, `mockDecisionTransport`, and `mockDecisionFailure` from `test-helpers.ts`.
11. Update this document in the same change.

## Testing

```bash
pnpm test:decisions
```

That runs `lib/decisions/*.test.ts` with `tsx --conditions=react-server`. Coverage includes the kill switch, shadow mode, fail-closed approval and safety, fail-open routers, the critical blocklist, thresholds, two-level skill routing, and all three approval modes.

Related: `lib/ai/tool-approvals.test.ts` checks that chat routes use `toolApprovalRulesFor` or `durableToolApprovalRules`.

## Known limitations

- `auto` skips the critical blocklist. The injection guard still applies.
- Live voice and meeting tools queue a mutating action for later owner approval; they cannot show the chat Allow/Deny card during the call.
- `always_ask` does not run the approval-gate safety call; background `shouldHoldForSafety` still can.
- Event triage uses the urgency score: urgent events run, and low-value events can be skipped.
- Skill routing uses business categories.
- `decide()` retries once on timeout or a transient error.
- A refusal fails the whole Decisions response.
- `approve_for_me` can make two gateway calls (injection, then the three predicates).
- The approval picker is session-only; guests do not see it.
- Two-level routing returns `null` if the model names a category key that is not in the partition map.
