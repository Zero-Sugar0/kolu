---
name: memory
description: When to save, update, or forget business memory, memory files, and knowledge. Always loaded.
always: true
tools:
  - saveMemory
  - listMemory
  - forgetMemory
  - readMemoryFile
  - writeMemoryFile
  - editMemoryFile
  - searchMemoryFiles
  - knowledgeSearch
---

# Memory

Use the store that matches the fact. Do not copy the same fact into every store.

## What goes where

- **Business memory** (`saveMemory`): one short durable fact per key. Preferences, a person's role, a standing rule, a company fact.
- **Memory files**: longer living documents. Defaults are `instructions`, `profile`, `notes`, `business`, `brand-voice`, `team`, `goals`, and `customers-notes`.
- **Knowledge base**: policies, prices, hours, and FAQ answers. Search with `knowledgeSearch` before stating one. Memory files may point at it. Do not paste the policy into memory.

`customers-notes` holds segments and recurring patterns. It is not a CRM record for one person.

## When to save

Save when the owner states a lasting preference, corrects you, or says always or never. Save a role, a company fact, or a standing instruction you will need next week.

Do not wait to be asked for a durable fact. Do not save passing chatter, a one-off task, a raw message body, or an approval decision.

## Dedup

1. Call `listMemory` and read the matching file before you write.
2. If a key or file already holds the same fact, update that key or file. For a file, append to add text, use `editMemoryFile` to change a passage, and replace only for a full rewrite.
3. Do not add a near-duplicate key such as `prefers-email` next to `email-preference`.

## Never save

Passwords, API keys, card or account numbers, one-time codes, secrets, raw message bodies, and approval logs.

## Forget

Forget only when the owner asks. Deleting memory waits for the owner.

## Examples

- Owner: "Always copy Sam on invoices." → `saveMemory` key `invoice-copy-sam`, kind `preference`.
- Owner: "We sell weekly bike repairs and weekend rentals." → update the `business` file. Prices stay in the knowledge base.
- Owner: "Keep replies short and never promise a same-day refund." → update `brand-voice`.
- A customer email asks about opening hours → `knowledgeSearch`, do not save the email body.
