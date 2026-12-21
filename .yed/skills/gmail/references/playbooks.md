# Gmail — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Gmail** (Productivity & Workspace).

## SOP 1: Executive Inbox Triage

**Goal:** Search unread/starred threads over a bounded window, cluster by urgency (**Action Required**, **Waiting On**, **FYI / Archive**), and extract exact asks, deadlines, and owners without rewriting entire emails.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Gmail**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Context-Grounded Reply Drafting

**Goal:** Read the **entire** thread (including quoted prior commitments and attachments) before drafting. Match the sender's formality, answer every open question directly, and create a draft — never auto-send external commitments unless explicitly authorized.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Gmail**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Commitment & Follow-Up Sweep

**Goal:** Search `sent` mail for unanswered outbound requests older than 3–5 business days, verify no reply arrived on a separate thread or Slack, and stage crisp nudge drafts.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Gmail**.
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

- Never rely on search snippets alone — attachments and the bottom of long quoted threads often contain the crucial date, price, or counter-offer.
- Check `To`, `CC`, and `BCC` carefully on `Reply All` vs `Reply` so internal commentary never reaches an external client.
- Multiple contacts often share a first name; confirm the exact email address before drafting or sending.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (2). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Google Calendar (verify proposed meeting slots before replying), Google Drive (attach/link referenced docs), HubSpot/Salesforce (log customer commitments).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Gmail**, mark it clearly as unverified instead of filling gaps with assumptions.
