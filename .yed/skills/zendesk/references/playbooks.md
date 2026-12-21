# Zendesk — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Zendesk** (Support & Customer Success).

## SOP 1: Audit & Context Retrieval in Zendesk

**Goal:** Start read-only: Search, create, update, tag, assign, and solve support tickets. Filter tightly by date, owner, or status so you inspect complete relevant records rather than noisy dumps. Surface anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Zendesk**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Execution & Structured Update in Zendesk

**Goal:** Once scope and exact target IDs are confirmed, execute the smallest clean change: Read ticket comments, post public replies or internal notes. Follow up with Look up customer profiles, organizations, and ticket history. Keep naming, tags, statuses, and relationships consistent with existing workspace conventions.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Zendesk**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Executive Handoff & Downstream Sync

**Goal:** Close the loop: Monitor backlog volume and trigger workflows on ticket events. Distill what changed, what requires human approval, and the concrete next owner/action so teammates can act immediately without reopening Zendesk.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Zendesk**.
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

- Posting an internal diagnosis as a public customer reply is an irreversible trust failure — explicitly verify reply visibility (`public` vs `internal note`) every single time.
- Solving or closing a ticket before confirming resolution skews SLA metrics and frustrates customers into opening duplicates.
- Refunds, credits, or account-level promises often require policy verification in billing/order systems before quoting an outcome.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (2). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Shopify/Stripe (verify orders & refunds), Jira/Linear (escalate confirmed product bugs), Slack (alert on-call for VIP escalations).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Zendesk**, mark it clearly as unverified instead of filling gaps with assumptions.
