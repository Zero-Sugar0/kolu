# Aikido Security — Deep Operational Playbooks for YED

Reference SOP loaded on demand for complex, multi-step, or high-stakes workflows in **Aikido Security** (Security & Identity).

## SOP 1: Audit & Context Retrieval in Aikido Security

**Goal:** Start read-only: Prioritize reachable/exploitable critical vulnerabilities over noise. Bound every query by date, status, or owner so you inspect complete relevant records instead of noisy dumps. Flag anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Aikido Security**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 2: Targeted Execution in Aikido Security

**Goal:** Confirm exact target IDs and environment first, then execute cleanly: Inspect affected repos, packages, and recommended fix versions. Follow through with Track SLA remediation progress across dev teams while preserving workspace naming, tags, and relationships.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Aikido Security**.
2. Verify key IDs, amounts, currencies, dates, or recipients against authoritative records.
3. Apply the minimal safe draft or mutation while preserving existing conventions and associations.
4. Confirm returned ID, status, or link—never declare completion without verifying the live response.
5. Hand back the structured output contract plus any blockers or approvals required.
## SOP 3: Executive Summary & Follow-Through

**Goal:** Close the loop: Create scoped remediation tickets. Deliver a crisp decision-ready handoff noting exact changes, risks found, and any approvals needed.

**Pre-Flight Checks**
- [ ] Confirm the exact workspace, subsidiary, project, tenant, or environment before reading/writing.
- [ ] Verify OAuth scopes/API permissions cover the requested step.
- [ ] Check for existing records, drafts, or tickets first to avoid duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Aikido Security**.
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

- Confusing a benign admin automation or staging host with a compromised production asset causes destructive false-positive lockouts—verify host/user context before recommending containment.
- Never dump plaintext secrets, API keys, private certs, or full session tokens into chat logs or shared channels.
- Bulk revoking SSO/IAM permissions can lock out emergency on-call responders; always preserve break-glass access.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in triggers—run scheduled polling with incremental timestamp/cursor filters.
- **Recommended Chaining:** Slack (private sec-ops alert channels), Jira/ServiceNow (track remediation SLAs), PagerDuty (page on-call for critical threats).
- **Zero Fabrication Rule:** If a record, metric, URL, or approval cannot be confirmed directly from **Aikido Security**, mark it clearly as unverified.
