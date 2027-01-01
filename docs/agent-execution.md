# Agent execution

This page is the developer guide for how a turn runs. Product behavior for departments is also summarized in [design/autonomy.md](design/autonomy.md).

## Chat path

Entry: [`app/(chat)/api/chat/route.ts`](<../app/(chat)/api/chat/route.ts>). `maxDuration` is 300 seconds.

1. Authenticate and check plan, model, and credits.
2. Build tools for the signed-in user. Guests get a small fixed set and no `findTools`. Tools the prompt names as immediately callable, including `listMemory`, `knowledgeSearch`, `webSearch`, `calendarList`, `createPlan`, and `timerSet`, stay always-on.
3. Optionally pre-load a skill with `withRoutedSkill`. If Jev is uncertain, a unique keyword match can still preload one skill. Loading stays optional.
4. History over the character budget is compacted. The compact note keeps decisions, ids, open work, and tool results from the dropped turns.
5. If [`isDurableChatEnabled()`](../lib/workflows/durable-flag.ts) is true and the model supports tools, start `durableChatTurn`. Otherwise stream inline.

Durable chat is on unless `DURABLE_CHAT=0`.

Each turn also receives the compact State of Yed block from `loadAgentContextParts`: approval mode, connected app names, open-work counts, and credits left. A failed part is omitted. See [memory-view-missions-site.md](memory-view-missions-site.md).

### Durable chat

[`lib/workflows/chat-turn.ts`](../lib/workflows/chat-turn.ts) is a `"use workflow"` function. Each model call and each tool call is a step.

- Step budget: `durableChatMaxSteps()`, default 48, override `DURABLE_CHAT_MAX_STEPS`.
- The inline path uses the same budget so opting out does not shorten the loop.
- Credits are checked before a model step and charged after it succeeds (`lib/workflows/credit-steps.ts`).
- The turn stops on the step cap, `askQuestionnaire`, or a stall (`stallStopWhen`).
- When decisions are on, `durableToolApprovalRules` applies the owner's approval mode to payments, deletions, phone calls, meeting joins, and outbound sends, and passes the latest user text into that check. Other ordinary writes never wait. Memory deletion always asks, including in `auto`. When decisions are off, purchases, `callPlace`, and memory deletion wait. Web chat also runs the inbound injection check on each new user message.
- [`createChatChunkTransform`](../lib/workflows/chat-chunks.ts) synthesizes `tool-input-available` when an approval continuation emits a tool result, error, denial, or approval request without the matching input chunk. Empty assistant bubbles that contain only `data-streamStatus` are not saved.
- After the owner approves a tool, the browser continues the turn once. [`shouldSendChatAutomatically`](../lib/ai/chat-auto-continue.ts) looks only at the last step and records the approval id, so a leftover `approval-responded` part from an earlier step cannot start another reply. Denials stay on the card and do not auto-continue.
- [`continuationAlreadyPersisted`](../lib/ai/approval-continuation.ts) drops a repeat approval or questionnaire continuation after that call already has a stored result or a later assistant reply. The duplicate request gets a finished stream and does not start another model run.
- An approval or questionnaire continuation reuses the waiting assistant message id for the stream and the save. Earlier thoughts and tool calls stay on that message, and the new parts are merged onto it.
- A message sent while a reply is running appears in the thread at once and waits. It is sent once as its own turn after the current reply finishes. It is not injected into the running turn, so the first reply is stored once and the queued answer follows that user message.
- `showPage` and `showDashboard` re-check saved output before drawing. A bad section is dropped, and a card that still cannot render shows its title and readable text instead of taking the chat down.
- On an approval or questionnaire continuation, the chat route appends [`continuationPrompt`](../lib/ai/prompts.ts) to the system instructions for both the durable workflow and the inline path. The model is told the user just answered, to continue from the new tool result or answer, and not to restate the previous status message or earlier reply.
- The browser reconnects with the workflow run id header `x-workflow-run-id`.
- Stop cancels the server run.
- Durable chat and event turns record telemetry without storing model inputs, outputs, or raw gateway errors in workflow state.
- CI runs the golden conversation checks, channel tests, agent-context tests, and a thin Playwright chat path. The chat path waits until the composer has hydrated and focused before it types. Stacked `cursor/**` pull requests run the same CI job.
- One chat runs one turn at a time. A second POST while a turn is in flight gets HTTP 409. The claim clears when the reply is saved, or after ten minutes if a run dies.

Durable chat validates `delegate` in the normal tool step, then runs department work as a checkpointed `DepartmentRun`. Each workflow step advances at most three department model steps and saves the earlier messages plus the new response messages, so a long task can resume without repeating a finished external action. Title and some status updates are not resent on reconnect.

### Inline chat

Used when durable chat is off. `streamText` still uses `durableChatMaxSteps()`. Approvals use `toolApprovalRulesFor`.

## Step budgets

From [`lib/ai/budgets.ts`](../lib/ai/budgets.ts):

| Surface | Cap |
| --- | --- |
| Chat and channel | 48 (`CHAT_MAX_STEPS`; durable chat also reads `DURABLE_CHAT_MAX_STEPS`) |
| Event | 40 |
| Recipe | 28 |
| Timer | 16 |
| Daily check | 16 |
| Autopilot | 20 (`AUTOPILOT_MAX_STEPS` in `lib/autopilot/run.ts`) |
| Mission cycle | 60 |
| Communication specialist / manager | 16 |

When a loop hits a cap or stalls, the reply records what finished and what remains. It does not claim the work completed. An unfinished event can hand off to a mission.

Legacy inline channel turns still use the `CHAT_MAX_STEPS` constant. Durable channel turns use `durableChatMaxSteps()`.

## Tool pool

The gateway refuses more than 128 tools. The active list stays at `GATEWAY_TOOL_LIMIT` (120) so there is headroom.

- Always-on tools are never dropped. The list is `ALWAYS_ON_TOOLS` in [`lib/ai/tool-pool.ts`](../lib/ai/tool-pool.ts), plus names starting with `COMPOSIO_`.
- `findTools` loads up to 12 matches. Exact names load every match.
- Loaded names are recovered from earlier `findTools` results in the history.
- `findTools` is also used on events, missions, and recipes.

Guests do not get `findTools`. They do get `find_skill`, `list_skills`, `load_skill`, and `read_skill_resource`. See [`lib/ai/guest-tools.ts`](../lib/ai/guest-tools.ts).

## Sub-agents

`delegate` hands work to a department in [`lib/ai/subagents/departments.ts`](../lib/ai/subagents/departments.ts). Departments: `research`, `lead`, `enrichment`, `coding`, `communication`, `sales`, `marketing`, `support`.

A manager can ask specialists in its own department. It cannot hand work to another department. Research does not get Forge or Reach.

## Unattended loops

Events, recipes, timers, daily check, autopilot, and channel unattended bits use `unattendedModelId()`. Default: GPT-6 Luna. The free Nemotron model is for titles and tests, not the production default.

## Prompt layout

Static instructions and always-on skills come first. Geo, the memory-file list, and the current time come last so the prefix can cache. On an approval or questionnaire continuation, the continuation instruction is appended after that assembled prompt. Skill lookup is not required before every ordinary tool call. See [`lib/skills/catalog.ts`](../lib/skills/catalog.ts).

## Related docs

- [Decisions](decisions.md)
- [Tools and Composio](tools-and-composio.md)
- [Skills](skills.md)
- [Events](events.md)
- [Missions](missions-phase-0.md)
- [Background work](background-work.md)
