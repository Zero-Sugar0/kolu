# Slack — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Slack** (Communication & Messaging).

## SOP 1: Channel Catch-Up & Decision Digest

**Goal:** Read recent channel history plus active thread replies (not just top-level messages). Output three tight buckets: **Decisions Made**, **Action Items (with owners)**, and **Open Blockers**.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Slack**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Incident / Launch War-Room Updates

**Goal:** Post crisp, scannable status updates in the dedicated thread (`Status`, `Impact`, `Current Action`, `Next Update ETA`). Keep updates factual and avoid speculating on root cause.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Slack**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Approval & Handoff Routing

**Goal:** Before executing a high-risk external action (refund, live deploy, campaign launch), post a compact approval summary tagging the exact owner with clear `Approve / Reject` context.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Slack**.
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

- Top-level history endpoints omit threaded replies — you must fetch thread replies separately or you will miss the actual answer.
- Posting to `#general` or large channels with `@channel`/`@here` creates real distraction; prefer threaded replies and direct tags.
- Always confirm workspace and private vs. public channel visibility before sharing sensitive revenue, HR, or customer PII.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (9). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Linear/Jira (convert Slack bug reports into tickets), Notion (archive final decisions), PagerDuty/Sentry (enrich alert messages with context).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Slack**, mark it clearly as unverified instead of filling gaps with assumptions.
