# Memory and knowledge

Yed keeps three related stores. They are not interchangeable.

## Memory files

Named markdown files the agent keeps across chats. Defaults: instructions, profile, notes, business, brand-voice, team, goals, customers-notes. Missing defaults are inserted for existing users and never overwritten.

| Item | Value |
| --- | --- |
| Code | [`lib/business/memory-files.ts`](../lib/business/memory-files.ts) |
| Table | `AgentMemoryFile` (migration `0006_agent_memory_files`; `0089` cascades deletes with the user; `0091` records who last wrote the file) |
| Tools | `listMemoryFiles`, `readMemoryFile`, `writeMemoryFile`, `editMemoryFile`, `deleteMemoryFile`, `searchMemoryFiles` |
| HTTP | `/api/workbook/memory-files` and `/api/workbook/memory-files/[name]` |
| Limits | 100 files per user, 50,000 characters per file |
| Names | lowercase letters, numbers, dashes, underscores, up to 64 characters |

`readMemoryFile`, `searchMemoryFiles`, `writeMemoryFile`, and `editMemoryFile` are always-on chat tools. `saveMemory` and `knowledgeSearch` are also always on. Use append to add text, `editMemoryFile` to change a passage, and replace only for a full rewrite. Channels include the file list in the prompt.

`forgetMemory` and `deleteMemoryFile` always ask the owner, including in `auto` mode and when decisions are off. The owner can list, read, create, update, and delete memory files from the Workbook Memory tab. A file opens as rendered Markdown, using the same renderer as chat. Edit switches to the textarea; Save uses the same PATCH route and returns to the rendered view. See [memory-view-missions-site.md](memory-view-missions-site.md). The routes require a signed-in plan owner and only touch that owner's files. Creating a file whose normalized name already exists returns 409 and leaves the existing file unchanged. Default files cannot be deleted; their content can be cleared. An owner edit is marked owner-written, and an agent edit is marked agent-written, so onboarding fill does not overwrite either.

Search is hybrid: keyword plus pgvector similarity, using `openai/text-embedding-3-small`. Unchanged content is skipped by hash. If embeddings are missing, search falls back to keyword matching. A resumable worker job at `/api/agent/memory-maintain` backfills embeddings and, when automatic memory is on, extracts durable facts from idle chats, meetings, and calls. The job shares the hourly `:00` QStash tick with the other background schedules.

Automatic memory is on by default. The owner can turn it off in Settings → Proactive. Auto-saved rows show their source on the Memory tab and can be deleted there. The extractor receives the finished transcript framed as untrusted data, and the existing secret filter still drops unsafe facts.

Extraction never overwrites a fact the owner or the agent wrote (`autoSaved` is false). It may insert a new key, or refresh a row that extraction itself saved earlier. The hourly job pages owners by oldest extract cursor, then user id, so the same 20 accounts are not the only ones processed. Chat extraction advances the cursor to the last message it actually read.

## Business memory

Workbook "memory" rows live in `businessMemory` ([`lib/business/store.ts`](../lib/business/store.ts)). The UI is the workbook memory tab. Edit: `PATCH /api/workbook/memory/[id]`. Delete: `DELETE /api/workbook/memory/[id]`. An owner edit marks the row as owner-written. Missions can write business memory.

Approval decisions stay on `missionApproval`. They are not written to business memory. Leftover `decision:%` rows are hidden from `listMemory` and the Memory tab. To delete those leftover rows, run the opt-in script (it does not run on deploy):

```bash
pnpm exec tsx --conditions=react-server scripts/cleanup-decision-memory.ts
pnpm exec tsx --conditions=react-server scripts/cleanup-decision-memory.ts --yes
```

The shared policy is [`lib/business/memory-policy.ts`](../lib/business/memory-policy.ts). Chat, channels, events, recipes, missions, autopilot, the daily check, voice, and meetings all use it. The always-on skill is [`.yed/skills/memory/SKILL.md`](../.yed/skills/memory/SKILL.md).

Onboarding fills `profile`, `business`, and `brand-voice` from the setup answers while each file is still the seeded default, or while the last write was onboarding. Hours, policies, and prices stay in the knowledge base; the memory files point there. Already-onboarded owners are filled the same way on the next context load, and with:

```bash
pnpm exec tsx --conditions=react-server scripts/backfill-onboarding-memory.ts
```

## Knowledge base

Structured entries the agent searches before stating a policy, price, hours rule, or FAQ answer.

| Item | Value |
| --- | --- |
| Code | [`lib/knowledge/store.ts`](../lib/knowledge/store.ts), [`lib/knowledge/rules.ts`](../lib/knowledge/rules.ts) |
| Table | `knowledgeEntry` |
| Limit | 500 entries per owner |
| Tools | knowledge tools from `createKnowledgeTools` |
| HTTP | `/api/knowledge/*`. The owner can edit an entry with `PATCH /api/knowledge/[id]`. |

Voice and meetings also expose `knowledgeSearch`. The in-meeting agent can also search, read, write, and edit memory files. It cannot delete a memory file or forget a business memory during a meeting. See `lib/voice/prompt.ts` and `lib/meetings/meeting-guide.ts`.

## Cross-channel context

[`lib/ai/cross-channel.ts`](../lib/ai/cross-channel.ts) keeps 80 channel history messages, including tool results, and loads recent work from the owner's chats so web chat and channels share context. The memory policy is injected once, from the shared agent context.

## Prompt placement

The memory-file list is loaded with other current context and placed after the static prompt prefix. See [agent-execution.md](agent-execution.md).
