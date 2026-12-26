# ServiceTitan — Deep Operational Playbooks for YED

Reference SOP loaded on demand for complex, multi-step, or high-stakes workflows in **ServiceTitan** (Field Service & Construction).

## SOP 1: Daily Dispatch & Capacity Check

**Goal:** Inspect open jobs, unassigned calls, technician skill zones, and cancelled slots to spot scheduling gaps and balance today's board.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **ServiceTitan**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 2: Estimate Follow-Up & Conversion Sweep

**Goal:** Pull open unsold estimates older than 48 hours sorted by value and job type, staging personalized follow-up drafts for CSRs/sales.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **ServiceTitan**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 3: Invoice & Membership Renewal Review

**Goal:** Flag completed jobs awaiting invoicing, overdue balances, and expiring service memberships to protect recurring revenue.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **ServiceTitan**.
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

- Verify exact business unit and zone before summarizing KPIs—blending commercial install with residential service skews average ticket and close rate.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in triggers—run scheduled polling with incremental timestamp/cursor filters.
- **Recommended Chaining:** QuickBooks/Xero/NetSuite (reconcile job costing & invoices), Slack/Teams (dispatch updates), Google Calendar (crew scheduling).
- **Zero Fabrication Rule:** If a record, metric, URL, or approval cannot be confirmed directly from **ServiceTitan**, mark it clearly as unverified.
