# Procore Core — Deep Operational Playbooks for YED

Reference SOP loaded on demand for complex, multi-step, or high-stakes workflows in **Procore Core** (Field Service & Construction).

## SOP 1: RFI & Submittal Critical-Path Sweep

**Goal:** List open RFIs and submittals approaching or past due date, rank by schedule impact and responsible party, and prepare a crisp weekly OAC (Owner-Architect-Contractor) update.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Procore Core**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 2: Daily Log & Field Issue Digest

**Goal:** Summarize recent daily logs, weather delays, manpower counts, and open punch-list items across active projects for leadership.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Procore Core**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 3: Budget & Change-Order Variance Check

**Goal:** Flag pending change events and budget line items trending over forecast so PMs act before margin erodes.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Procore Core**.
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

- Always scope queries by exact `company_id` and `project_id`—identical drawing numbers and RFI titles repeat across jobsites.
- Keep safety observations elevated separately from routine administrative punch items.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in triggers—run scheduled polling with incremental timestamp/cursor filters.
- **Recommended Chaining:** QuickBooks/Xero/NetSuite (reconcile job costing & invoices), Slack/Teams (dispatch updates), Google Calendar (crew scheduling).
- **Zero Fabrication Rule:** If a record, metric, URL, or approval cannot be confirmed directly from **Procore Core**, mark it clearly as unverified.
