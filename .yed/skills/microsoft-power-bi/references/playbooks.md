# Microsoft Power Bi — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Microsoft Power Bi** (Data & Analytics).

## SOP 1: Audit & Context Retrieval in Microsoft Power Bi

**Goal:** Start read-only: List workspaces, reports, dashboards, and semantic datasets. Filter tightly by date, owner, or status so you inspect complete relevant records rather than noisy dumps. Surface anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Microsoft Power Bi**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Execution & Structured Update in Microsoft Power Bi

**Goal:** Once scope and exact target IDs are confirmed, execute the smallest clean change: Inspect dataset tables, refresh history, and health status. Follow up with Trigger dataset refreshes and retrieve report metadata. Keep naming, tags, statuses, and relationships consistent with existing workspace conventions.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Microsoft Power Bi**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Executive Handoff & Downstream Sync

**Goal:** Close the loop: Surface BI KPIs and workspace analytics for stakeholders. Distill what changed, what requires human approval, and the concrete next owner/action so teammates can act immediately without reopening Microsoft Power Bi.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Microsoft Power Bi**.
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

- Querying raw tables without `LIMIT` or partition date filters causes slow jobs and surprise compute bills.
- Mixing UTC and local time zones shifts daily revenue/event counts across midnight boundaries — state the timezone explicitly.
- NULLs, duplicate event IDs, and bot traffic quietly distort conversion rates; sanity-check row counts and distinct IDs.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in event triggers—schedule bounded polling using incremental timestamps/cursors.
- **Recommended Chaining:** Google Sheets/Excel (publish stakeholder models), Notion/Docs (write executive memos), Slack (deliver scheduled KPI digests).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Microsoft Power Bi**, mark it clearly as unverified instead of filling gaps with assumptions.
