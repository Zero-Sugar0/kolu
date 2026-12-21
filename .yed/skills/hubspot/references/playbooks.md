# HubSpot — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **HubSpot** (CRM & Sales).

## SOP 1: Pipeline Hygiene & Deal Risk Audit

**Goal:** Scan open deals by stage, flag deals with past close dates, missing next steps, zero recent activity (>14 days), or missing primary contacts, and produce a ranked cleanup list for sales leadership.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **HubSpot**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Lead Qualification & Deduplicated Creation

**Goal:** Search Contacts and Companies by email and domain first. If net-new, create and **associate** Contact ↔ Company ↔ Deal properly, populate lifecycle stage, and log the source context.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **HubSpot**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Account Pre-Call Context Pack

**Goal:** Pull the Company, linked Contacts, open Deals, recent engagement notes, and support Tickets to generate a 1-page deal brief before any executive call.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **HubSpot**.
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

- Creating a Deal without associating its Company and Contact hides it from account rollups and breaks attribution reports.
- Custom pipeline stage IDs vary per portal; always fetch pipeline definitions before updating a deal stage.
- Mass-enrolling contacts in sequences or overwriting lifecycle stages triggers automated emails — confirm before bulk writes.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (2). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Apollo/Clay (enrich firmographics), Gmail/Outlook (draft contextual outreach), Slack (alert reps on stalled deals), Stripe/QuickBooks (verify closed-won billing).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **HubSpot**, mark it clearly as unverified instead of filling gaps with assumptions.
