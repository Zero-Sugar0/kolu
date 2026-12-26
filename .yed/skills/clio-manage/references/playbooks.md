# Clio Manage — Deep Operational Playbooks for YED

Reference SOP loaded on demand for complex, multi-step, or high-stakes workflows in **Clio Manage** (Legal & Contracts).

## SOP 1: Open Matter & Deadline Radar

**Goal:** Pull active matters, upcoming statute/filing dates, and overdue tasks, highlighting approaching critical deadlines with explicit dates and assigned attorneys.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Clio Manage**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 2: Unbilled Time & WIP Review

**Goal:** Summarize unbilled time entries and expenses by matter, flag missing descriptions or aged WIP (>30 days), and prepare pre-bill review notes.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Clio Manage**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 3: Client Onboarding & Conflict Check Prep

**Goal:** Search existing contacts and matters by name, company, and related parties to surface potential conflicts before opening a new matter.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Clio Manage**.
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

- Strict ethical walls and attorney-client privilege apply—never cross-share details from one client matter into another channel or summary.
- Verify exact billing rate and trust-account balance before staging any client invoice.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in triggers—run scheduled polling with incremental timestamp/cursor filters.
- **Recommended Chaining:** DocuSign/Ironclad/Dropbox Sign (track execution), Salesforce/HubSpot (update deal close blockers), Google Drive/SharePoint (archive executed PDFs).
- **Zero Fabrication Rule:** If a record, metric, URL, or approval cannot be confirmed directly from **Clio Manage**, mark it clearly as unverified.
