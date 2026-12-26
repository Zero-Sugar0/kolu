# Microsoft Entra ID — Deep Operational Playbooks for YED

Reference SOP loaded on demand for complex, multi-step, or high-stakes workflows in **Microsoft Entra ID** (Security & Identity).

## SOP 1: Offboarding & Stale-Account Audit

**Goal:** Cross-check enabled users against HR status/last sign-in dates, flag stale guest accounts and orphaned app registrations, and stage a review list for IT.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Microsoft Entra ID**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 2: Risky Sign-In Investigation

**Goal:** Inspect impossible travel, MFA failures, and suspicious IP patterns for flagged users; separate VPN/travel false positives from real credential-stuffing or takeover.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Microsoft Entra ID**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 3: Privileged Role & Group Review

**Goal:** Enumerate Global Admins, Billing Admins, and high-privilege security groups to support SOC 2 / ISO 27001 quarterly access reviews.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Microsoft Entra ID**.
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

- Removing a user's license immediately disconnects email/OneDrive access—confirm mailbox forwarding or legal hold status first.
- Never disable emergency break-glass accounts during cleanup sweeps.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in triggers—run scheduled polling with incremental timestamp/cursor filters.
- **Recommended Chaining:** Slack (private sec-ops alert channels), Jira/ServiceNow (track remediation SLAs), PagerDuty (page on-call for critical threats).
- **Zero Fabrication Rule:** If a record, metric, URL, or approval cannot be confirmed directly from **Microsoft Entra ID**, mark it clearly as unverified.
