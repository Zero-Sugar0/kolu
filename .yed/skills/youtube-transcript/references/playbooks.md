# YouTube Transcript — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **YouTube Transcript** (Marketing & Social).

## SOP 1: Audit & Context Retrieval in YouTube Transcript

**Goal:** Start read-only: Fetch full video transcripts with timestamps and language options. Filter tightly by date, owner, or status so you inspect complete relevant records rather than noisy dumps. Surface anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **YouTube Transcript**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Execution & Structured Update in YouTube Transcript

**Goal:** Once scope and exact target IDs are confirmed, execute the smallest clean change: Summarize long talks, tutorials, podcasts, and lectures. Follow up with Extract quotes, chapters, and action items from video content. Keep naming, tags, statuses, and relationships consistent with existing workspace conventions.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **YouTube Transcript**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Executive Handoff & Downstream Sync

**Goal:** Close the loop: Feed transcripts into notes, blogs, or RAG indexes. Distill what changed, what requires human approval, and the concrete next owner/action so teammates can act immediately without reopening YouTube Transcript.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **YouTube Transcript**.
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

- Confusing organic draft creation with live publishing (or pausing the wrong ad set) burns brand equity or budget immediately.
- Always check time zones, destination links, UTM parameters, and image aspect ratios before scheduling public campaigns.
- Attribution windows differ across ad platforms — never add conversion totals from two platforms together as deduplicated net-new revenue.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in event triggers—schedule bounded polling using incremental timestamps/cursors.
- **Recommended Chaining:** Figma/Canva (prepare creatives), Google Analytics/PostHog (measure downstream conversion), Notion/Airtable (manage content calendar).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **YouTube Transcript**, mark it clearly as unverified instead of filling gaps with assumptions.
