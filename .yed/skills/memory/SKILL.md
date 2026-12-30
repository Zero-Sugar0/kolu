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

## Read before acting

- At the start of substantial work, read `instructions` and `profile`.
- Before customer-facing text, read `brand-voice`.
- Call `listMemory` or `searchMemoryFiles` before you write.

## What goes where

- **Business memory** (`saveMemory`): one short durable fact per key.
- **Memory files**: longer living documents. Defaults: instructions, profile, notes, business, brand-voice, team, goals, customers-notes.
- **Knowledge base**: policies, prices, hours, and FAQ answers. Search with `knowledgeSearch`. Do not paste the policy into memory.

## Resolve conflicts

Newer, owner-stated facts beat older or auto-saved ones. Update the existing key or file. Do not keep both.

Auto-saved facts are lower trust. Confirm with the owner before relying on one for a price, promise, send, or other consequential action.

## Dedup

1. Call `listMemory` and read the matching file before you write.
2. If a key or file already holds the same fact, update that key or file.
3. Do not add a near-duplicate key such as `prefers-email` next to `email-preference`.

## Append, edit, or replace

- Add a dated line → append with `writeMemoryFile`.
- Change one passage → `editMemoryFile`.
- Rewrite the whole file → replace with `writeMemoryFile` only when the owner asked for a full rewrite.

## Never save

Passwords, API keys, card or account numbers, one-time codes, secrets, raw message bodies, and approval logs.

## Forget

Forget only when the owner asks. Deleting memory waits for the owner on every path.

## Examples

- Owner: "Always copy Sam on invoices." → `saveMemory` key `invoice-copy-sam`.
- Draft a customer reply → read `brand-voice` first.
- Auto-saved "hours: Friday" conflicts with the owner saying Saturday → keep Saturday and update the key.
- A paragraph in `notes` is wrong → `editMemoryFile`, do not replace the file.
