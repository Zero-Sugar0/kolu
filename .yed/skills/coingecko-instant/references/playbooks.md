# CoinGecko Instant — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **CoinGecko Instant** (E-Commerce & Finance).

## SOP 1: Audit & Context Retrieval in CoinGecko Instant

**Goal:** Start read-only: Look up real-time prices, 24h changes, volume, and market cap. Filter tightly by date, owner, or status so you inspect complete relevant records rather than noisy dumps. Surface anomalies, duplicates, or overdue items before changing anything.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **CoinGecko Instant**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Execution & Structured Update in CoinGecko Instant

**Goal:** Once scope and exact target IDs are confirmed, execute the smallest clean change: Fetch historical price series and OHLC data. Follow up with Compare tokens, exchanges, and trending categories. Keep naming, tags, statuses, and relationships consistent with existing workspace conventions.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **CoinGecko Instant**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Executive Handoff & Downstream Sync

**Goal:** Close the loop: Ground market dashboards and portfolio summaries. Distill what changed, what requires human approval, and the concrete next owner/action so teammates can act immediately without reopening CoinGecko Instant.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **CoinGecko Instant**.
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

- Amounts are frequently stored in **minor units** (cents/kobo/pence) or integer strings — confirm currency and unit scale before calculating or issuing any refund/invoice.
- Never retry a payment, payout, refund, or live order without checking idempotency keys or prior transaction status to avoid double-charging.
- Refunds, cancellations, transfers, and live trades are high-stakes external commitments — always stage details and obtain human approval first.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in event triggers—schedule bounded polling using incremental timestamps/cursors.
- **Recommended Chaining:** QuickBooks/Xero (reconcile books), Zendesk/Gorgias (resolve order disputes), Slack (route approval requests for refunds/payouts).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **CoinGecko Instant**, mark it clearly as unverified instead of filling gaps with assumptions.
