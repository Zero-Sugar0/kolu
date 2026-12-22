# Google Calendar — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Google Calendar** (Productivity & Workspace).

## SOP 1: Conflict-Free Scheduling

**Goal:** Check free/busy across **all** required attendees and secondary calendars, respect working hours and buffer gaps between meetings, and propose 2–3 concrete options with explicit timezone labels.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Google Calendar**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Pre-Meeting Briefing Prep

**Goal:** List the next 24h of external meetings, pull attendee emails/domains, check recent email threads or CRM records for each account, and produce a 5-line brief per meeting (goal, open loops, key ask).

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Google Calendar**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Calendar Hygiene & Rescheduling

**Goal:** When moving an event, verify the new slot before canceling the old one, preserve conferencing links and descriptions, and clearly notify attendees of the time change.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Google Calendar**.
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

- Always resolve relative dates (`next Tuesday`, `tomorrow`) explicitly with weekday, calendar date, and timezone — never guess AM/PM or DST offsets.
- Recurring series edits can accidentally wipe future exceptions or delete the whole series instead of a single instance — verify scope (`single instance` vs `all future`).

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (6). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Gmail (coordinate invites & send context), Zoom/Google Meet (confirm conferencing link), Fireflies/Fathom (pull notes from prior calls).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Google Calendar**, mark it clearly as unverified instead of filling gaps with assumptions.
