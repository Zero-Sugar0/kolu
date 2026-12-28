# Memory and knowledge

Yed keeps three related stores. They are not interchangeable.

## Memory files

Named markdown files the agent keeps across chats: instructions, profile, project notes.

| Item | Value |
| --- | --- |
| Code | [`lib/business/memory-files.ts`](../lib/business/memory-files.ts) |
| Table | `AgentMemoryFile` (migration `0006_agent_memory_files`) |
| Tools | `listMemoryFiles`, `readMemoryFile`, `writeMemoryFile`, `deleteMemoryFile`, `searchMemoryFiles` |
| Limits | 100 files per user, 50,000 characters per file |
| Names | lowercase letters, numbers, dashes, underscores, up to 64 characters |

`readMemoryFile`, `searchMemoryFiles`, and `writeMemoryFile` are always-on chat tools. Channels include the file list in the prompt. There is no REST CRUD for these files.

## Business memory

Workbook "memory" rows live in `businessMemory` ([`lib/business/store.ts`](../lib/business/store.ts)). The UI is the workbook memory tab. Delete: `DELETE /api/workbook/memory/[id]`. Missions can write business memory.

## Knowledge base

Structured entries the agent searches before stating a policy, price, hours rule, or FAQ answer.

| Item | Value |
| --- | --- |
| Code | [`lib/knowledge/store.ts`](../lib/knowledge/store.ts), [`lib/knowledge/rules.ts`](../lib/knowledge/rules.ts) |
| Table | `knowledgeEntry` |
| Limit | 500 entries per owner |
| Tools | knowledge tools from `createKnowledgeTools` |
| HTTP | `/api/knowledge/*` |

Voice and meetings also expose `knowledgeSearch`. The in-meeting agent can also search, read and write memory files. It cannot delete a memory file or forget a business memory during a meeting. See `lib/voice/prompt.ts` and `lib/meetings/meeting-guide.ts`.

## Cross-channel context

[`lib/ai/cross-channel.ts`](../lib/ai/cross-channel.ts) keeps 80 channel history messages, compacts dropped history, and adds recent summaries so web chat and channels share context.

## Prompt placement

The memory-file list is loaded with other current context and placed after the static prompt prefix. See [agent-execution.md](agent-execution.md).
