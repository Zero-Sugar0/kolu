# Linear — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Linear** (Project Management).

## SOP 1: Issue Triage & Deduplication

**Goal:** Search existing active and recently completed issues before filing a bug or feature request. Set exact team, priority, label, and concise reproduction/acceptance criteria.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Linear**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Cycle Health & Blocker Rollup

**Goal:** Pull all issues in the active cycle, group by status (`In Progress`, `In Review`, `Blocked`, `Todo`), highlight slipping commitments, and surface unassigned high-priority work.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Linear**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Customer-Bug Escalation

**Goal:** Translate a customer support ticket into a reproducible engineering issue containing expected vs. actual behavior, severity, affected account tier, and link back to the original ticket.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Linear**.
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

- Every Linear team has its own workflow states (`Triage`, `Backlog`, `In Progress`, `Done`) — fetch team states before attempting a transition.
- Do not dump vague 1-line tickets; always include context, impact, and link to source evidence.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (12). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** GitHub/GitLab (auto-link PRs), Sentry (attach stack traces), Slack (post cycle standup digests), Intercom/Plain (keep customers updated on fixes).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Linear**, mark it clearly as unverified instead of filling gaps with assumptions.
