# Procore Quality & Safety — Deep Operational Playbooks for YED

Reference SOP loaded on demand for complex, multi-step, or high-stakes workflows in **Procore Quality & Safety** (Field Service & Construction).

## SOP 1: Audit & Context Retrieval in Procore Quality & Safety

**Goal:** Start read-only: Track open safety observations, near misses, and incident logs. Bound every query by date, status, or owner so you inspect complete relevant records instead of noisy dumps. Flag anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Procore Quality & Safety**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 2: Targeted Execution in Procore Quality & Safety

**Goal:** Confirm exact target IDs and environment first, then execute cleanly: Flag overdue corrective actions by trade/contractor. Follow through with Audit inspection completion rates across jobsites while preserving workspace naming, tags, and relationships.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Procore Quality & Safety**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 3: Executive Summary & Follow-Through

**Goal:** Close the loop: Escalate high-severity safety risks immediately. Deliver a crisp decision-ready handoff noting exact changes, risks found, and any approvals needed.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Procore Quality & Safety**.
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

- Line items, RFIs, change orders, and invoices differ sharply across phases/cost codes—confirm the exact project ID and cost code before reporting totals.
- Safety inspection failures and overdue compliance items require immediate escalation rather than burying them in a weekly summary.
- Dispatching or rescheduling a technician affects real trucks and customer appointments—confirm availability and travel windows before committing.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in triggers—run scheduled polling with incremental timestamp/cursor filters.
- **Recommended Chaining:** QuickBooks/Xero/NetSuite (reconcile job costing & invoices), Slack/Teams (dispatch updates), Google Calendar (crew scheduling).
- **Zero Fabrication Rule:** If a record, metric, URL, or approval cannot be confirmed directly from **Procore Quality & Safety**, mark it clearly as unverified.
