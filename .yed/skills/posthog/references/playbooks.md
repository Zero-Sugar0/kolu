# PostHog — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **PostHog** (Analytics & SEO).

## SOP 1: Activation & Funnel Drop-Off Audit

**Goal:** Run a bounded funnel query from signup through core activation event, inspect the steepest step-to-step drop, and segment by acquisition channel or device.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **PostHog**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Feature Launch & Retention Impact

**Goal:** Compare cohort retention and daily active usage before vs. after a feature flag rollout or release date, flagging sample-size caveats.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **PostHog**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Anomaly & HogQL Deep Dive

**Goal:** Investigate sudden event spikes or drops, verify it isn't tracking breakage or bot traffic, and isolate affected releases/pages.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **PostHog**.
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

- Test/internal team events pollute conversion metrics if not excluded — confirm internal-user filters are applied.
- Recent incomplete days and timezone mismatches make daily trend charts look artificially down — exclude the partial current day for comparisons.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (11). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** LaunchDarkly (correlate feature flags), Linear/Jira (assign UX/funnel fixes), Slack (deliver weekly growth digests).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **PostHog**, mark it clearly as unverified instead of filling gaps with assumptions.
