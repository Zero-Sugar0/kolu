# Notion — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Notion** (Productivity & Workspace).

## SOP 1: Knowledge Retrieval & Synthesis

**Goal:** Search across pages and databases by title and keyword, inspect the full block tree (including child pages/toggles), and synthesize a cited answer without hallucinating missing policy details.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Notion**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Structured Meeting-to-Action Capture

**Goal:** Create or append a meeting page using consistent properties (`Date`, `Attendees`, `Type`, `Decisions`, `Action Items`) and link each action item to its owner and due date.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Notion**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Database Hygiene & Status Rollup

**Goal:** Query the target database schema first to confirm exact property names/select options, update rows cleanly, and summarize overdue or unowned items.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Notion**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.

## Failure-Mode Recovery Matrix

| Failure Signal | YED Recovery Action |
| --- | --- |
| Empty or zero results | Broaden date window, check alternate spellings/domains/aliases, confirm workspace/environment. |
| Permission / `401` / `403` error | Stop immediately—do not loop retries. State which exact scope or access level is missing and ask the user to reconnect. |
| Rate limit (`429`) | Back off exponentially, batch reads where supported, narrow query filters, and avoid re-fetching unchanged pages. |
| Validation / schema mismatch (`400` / `422`) | Fetch live field/status/pipeline metadata first instead of guessing display names, IDs, or enum values. |
| Partial / truncated response | Follow pagination cursors or inspect sub-items individually before summarizing counts or declaring completeness. |
| Ambiguous entity match | Do not guess between similarly named records or people—present the top candidates with distinguishing attributes and confirm. |

## Platform-Specific Traps to Watch For

- Notion API search results can lag slightly after newly created pages and return only top-level titles — always fetch full blocks before summarizing.
- Updating a database property requires exact option names and types (`select`, `multi_select`, `relation`, `status`); mismatched types fail hard.
- Never overwrite an entire page body when appending a section — append blocks surgically to preserve existing comments and formatting.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (8). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Slack (share page summaries), Linear/Jira (escalate technical action items), Google Drive (link heavy PDFs/spreadsheets).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Notion**, mark it clearly as unverified instead of filling gaps with assumptions.
