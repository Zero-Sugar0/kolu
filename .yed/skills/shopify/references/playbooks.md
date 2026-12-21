# Shopify — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **Shopify** (E-Commerce & Finance).

## SOP 1: Order & WISMO Support Diagnosis

**Goal:** Look up the order by order number/email, verify payment status, fulfillment status, tracking checkpoints, and refund history before drafting any customer response.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Shopify**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Inventory & Stockout Risk Sweep

**Goal:** Compare active product variants with low on-hand quantities against recent order velocity, surface top SKUs at risk of stockout, and draft a reorder alert for operations.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Shopify**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Refund / Cancellation Staging

**Goal:** Calculate exact refundable line items, shipping, and tax amounts, verify store return policy eligibility, and present the complete breakdown for human approval before executing.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **Shopify**.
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

- Refunding an order does **not** always restock inventory automatically — verify whether restocking should be enabled.
- Unfulfilled vs. partially fulfilled vs. archived orders behave differently under cancellations; inspect exact fulfillment state first.
- Draft orders and live orders live in separate endpoints; confirm which one the team is referencing.

## Automation & Handoff Notes

- **Trigger Strategy:** Event-driven triggers are available (45). Use idempotency keys (object ID + event type/timestamp) in downstream handlers.
- **Recommended Chaining:** Gorgias/Zendesk (resolve customer tickets), AfterShip/Shippo (track transit exceptions), Klaviyo (segment repeat/VIP buyers).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **Shopify**, mark it clearly as unverified instead of filling gaps with assumptions.
