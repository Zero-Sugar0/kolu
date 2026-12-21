# Stripe — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Stripe** (E-Commerce & Finance).

## SOP 1: Failed-Payment & Churn Recovery

**Goal:** List recent `open` or `past_due` invoices and failed payment intents, group by failure reason (`insufficient_funds`, `expired_card`, `authentication_required`), prioritize highest MRR at risk, and draft tailored outreach for Account Owners.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Stripe**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Dispute & Refund Investigation

**Goal:** Inspect the exact charge, customer, invoice line items, and refund history before recommending action. Verify whether the customer already received a partial refund or credit, then present exact amounts for human approval before issuing a refund.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Stripe**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Subscription & MRR Health Check

**Goal:** Pull active/trialing/canceled subscriptions across a defined window, convert minor currency units to standard units, distinguish one-time charges from recurring revenue, and flag anomalies or unusual churn spikes.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Stripe**.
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

- **Minor-unit trap**: Stripe stores USD/EUR/GBP amounts in **cents/pence** (`4900` = `$49.00`), while zero-decimal currencies like JPY do not divide by 100. Always inspect currency decimals before reporting or refunding!
- **Test vs. Live mode**: Confirm you are operating in the intended Stripe mode before making any state change or citing revenue figures.
- Never retry a charge or refund without checking existing transaction status/idempotency — double-refunds destroy margin and create accounting messes.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (40). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** QuickBooks/Xero (sync payouts & invoices), Zendesk/Intercom (ground billing support replies), HubSpot/Salesforce (update account health & churn risk).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Stripe**, mark it clearly as unverified instead of filling gaps with assumptions.
