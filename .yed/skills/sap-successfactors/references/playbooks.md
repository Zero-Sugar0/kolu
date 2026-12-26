# SAP SuccessFactors — Deep Operational Playbooks for YED

Reference SOP loaded on demand for complex, multi-step, or high-stakes workflows in **SAP SuccessFactors** (HR & Recruiting).

## SOP 1: Audit & Context Retrieval in SAP SuccessFactors

**Goal:** Start read-only: Query authorized worker profiles, positions, and org hierarchies. Bound every query by date, status, or owner so you inspect complete relevant records instead of noisy dumps. Flag anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **SAP SuccessFactors**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 2: Targeted Execution in SAP SuccessFactors

**Goal:** Confirm exact target IDs and environment first, then execute cleanly: Track recruiting requisitions and onboarding tasks. Follow through with Summarize workforce headcount and learning compliance while preserving workspace naming, tags, and relationships.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **SAP SuccessFactors**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 3: Executive Summary & Follow-Through

**Goal:** Close the loop: Guard sensitive HR/comp data. Deliver a crisp decision-ready handoff noting exact changes, risks found, and any approvals needed.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **SAP SuccessFactors**.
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

- PII, compensation, medical leave, and interview scorecards are highly confidential — restrict outputs to authorized stakeholders and never post to public channels.
- Sending candidate rejections, offers, or payroll changes is irreversible and legally sensitive — always draft for human approval first.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in triggers—run scheduled polling with incremental timestamp/cursor filters.
- **Recommended Chaining:** Google Calendar/Calendly (book interviews), Slack/Email (coordinate hiring loops privately), DocuSign/PandaDoc (prepare offer letters).
- **Zero Fabrication Rule:** If a record, metric, URL, or approval cannot be confirmed directly from **SAP SuccessFactors**, mark it clearly as unverified.
