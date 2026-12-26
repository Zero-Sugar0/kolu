# Agent Mail Instant — Deep Operational Playbooks for YED

Reference SOP loaded on demand for complex, multi-step, or high-stakes workflows in **Agent Mail Instant** (Communication & Messaging).

## SOP 1: Audit & Context Retrieval in Agent Mail Instant

**Goal:** Start read-only: Manage dedicated agent inboxes, threads, and attachments. Bound every query by date, status, or owner so you inspect complete relevant records instead of noisy dumps. Flag anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Agent Mail Instant**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 2: Targeted Execution in Agent Mail Instant

**Goal:** Confirm exact target IDs and environment first, then execute cleanly: Read inbound emails and draft contextual replies. Follow through with Filter spam/noise before invoking reasoning while preserving workspace naming, tags, and relationships.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Agent Mail Instant**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 3: Executive Summary & Follow-Through

**Goal:** Close the loop: React to inbound mail triggers. Deliver a crisp decision-ready handoff noting exact changes, risks found, and any approvals needed.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Agent Mail Instant**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.

## Failure-Mode Recovery Matrix

| Failure Signal | YED Recovery Action |
| --- | --- |
| Empty or zero results | Broaden date range, check aliases/domains/IDs, verify environment/subsidiary. |
| `401` / `403` permission error | Stop immediately—do not loop retries. State exact missing scope and ask user to reconnect. |
| `429` rate limit | Back off exponentially, batch reads where supported, narrow filters. |
| `400` / `422` validation error | Fetch live schema, status codes, or custom-field metadata instead of guessing names. |
| Partial / truncated output | Follow pagination cursors before quoting totals or declaring completeness. |
| Ambiguous entity match | Do not guess between similar records—present top candidates with distinguishing facts. |

## Platform-Specific Traps

- Replying at the top level instead of inside the active thread fragments context and notifies the whole channel unnecessarily.
- Drafting external messages using unverified internal assumptions risks customer trust and legal exposure — verify facts first and pause before sending.
- Searching only recent messages misses commitments made weeks earlier; widen date filters when tracking approvals or promises.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (1). Deduplicate handlers by object ID + event timestamp.
- **Recommended Chaining:** Notion/Docs (capture decisions), HubSpot/Salesforce (log customer commitments), Linear/Asana (create action-item tasks).
- **Zero Fabrication Rule:** If a record, metric, URL, or approval cannot be confirmed directly from **Agent Mail Instant**, mark it clearly as unverified.
