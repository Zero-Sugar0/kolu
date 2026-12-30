---
name: knowledge-base
description: Search the knowledge base before stating a policy, price, hours rule, or FAQ. Propose changes; never invent an answer.
tools:
  - knowledgeSearch
  - knowledgeRead
  - knowledgeProposeEntry
---

# Knowledge base

Policies, prices, hours, and FAQ answers live here. Memory is for short standing facts and living files. Do not copy a policy into memory.

## Read

1. Call `knowledgeSearch` before stating a policy, price, hours rule, or FAQ answer.
2. Call `knowledgeRead` when you need the full entry.
3. If nothing matches, say you do not have that answer. Never invent one.

## Write

The agent does not write knowledge directly. Call `knowledgeProposeEntry` with the title, content, and reason. It takes effect only after the owner approves.

## Examples

- Customer: "Are you open Sunday?" → `knowledgeSearch` for hours, then answer from the match.
- Owner: "Refunds are 14 days now." → `knowledgeProposeEntry` to change the refund entry. Do not `saveMemory` the policy.
- No match for a price → say the price is not in the knowledge base.
