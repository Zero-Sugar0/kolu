# Salesforce — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Salesforce** (CRM & Sales).

## SOP 1: Targeted SOQL Pipeline & Forecast Pull

**Goal:** Run scoped SOQL queries filtering by `IsClosed = false`, `CloseDate`, and explicit field lists (never `SELECT *`). Summarize weighted vs. unweighted pipeline, stage conversion bottlenecks, and slipped deals.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Salesforce**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Account & Opportunity Deduplication

**Goal:** Check existing Leads, Contacts, and Accounts by normalized email/domain before inserting new records. Link Opportunities to the correct Account and OpportunityContactRole.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Salesforce**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Deal Inspection & Next-Step Enforcement

**Goal:** Inspect open enterprise Opportunities for single-threading, stale `NextStep` fields, or overdue tasks, and prepare a concise manager review checklist.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Salesforce**.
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

- Enterprise orgs have custom validation rules, required fields, and Apex triggers — writes can fail or cascade notifications if required fields are omitted.
- SOQL uses API field names (often ending in `__c` for custom fields), not UI display labels — inspect object metadata first.
- Always cap SOQL results with `LIMIT` and paginate when reviewing large datasets.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (7). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Gong/Fathom (sync call notes to Opportunities), Slack (deal-room alerts), DocuSign/PandaDoc (track contract signatures).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Salesforce**, mark it clearly as unverified instead of filling gaps with assumptions.
