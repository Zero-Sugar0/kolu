# LaunchDarkly — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **LaunchDarkly** (Developer Tools & Cloud).

## SOP 1: Audit & Context Retrieval in LaunchDarkly

**Goal:** Start read-only: List feature flags, environments, and targeting rules. Filter tightly by date, owner, or status so you inspect complete relevant records rather than noisy dumps. Surface anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **LaunchDarkly**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Execution & Structured Update in LaunchDarkly

**Goal:** Once scope and exact target IDs are confirmed, execute the smallest clean change: Inspect flag evaluation status, rollout percentages, and audit logs. Follow up with Toggle flags or update targeting with explicit confirmation. Keep naming, tags, statuses, and relationships consistent with existing workspace conventions.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **LaunchDarkly**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Executive Handoff & Downstream Sync

**Goal:** Close the loop: React to flag change events via triggers. Distill what changed, what requires human approval, and the concrete next owner/action so teammates can act immediately without reopening LaunchDarkly.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **LaunchDarkly**.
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

- Confusing staging/preview with production environments causes catastrophic outages — confirm environment, project ID, and branch before every write.
- Unbounded log or list queries time out or blow context budgets; always constrain by time window, severity, or page size.
- Force-pushing, rotating live secrets, toggling production flags, or running destructive migrations without a rollback plan turns a small fix into a Sev-1.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (16). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Sentry/Datadog (pull error context), Linear/Jira (track remediation), Slack (notify release channels), PagerDuty (escalate Sev-1).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **LaunchDarkly**, mark it clearly as unverified instead of filling gaps with assumptions.
