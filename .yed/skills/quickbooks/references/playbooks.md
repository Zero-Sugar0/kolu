# QuickBooks — Deep Operational Playbooks for YED

Reference guide loaded on demand when executing complex, multi-step, or high-stakes workflows in **QuickBooks** (E-Commerce & Finance).

## SOP 1: Accounts Receivable (AR) Aging & Collections

**Goal:** Pull overdue customer invoices bucketed by 1–30, 31–60, and 60+ days, verify whether payments already hit Stripe/bank feeds, and stage polite collection drafts.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **QuickBooks**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 2: Financial Snapshot (P&L & Cashflow)

**Goal:** Generate a period-over-period Profit & Loss and Balance Sheet comparison, highlight top variance line items, and explain revenue/margin shifts clearly.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **QuickBooks**.
2. Cross-check key figures, IDs, dates, currencies, or recipients against source-of-truth records.
3. Produce the minimal safe draft or mutation; preserve existing formatting, tags, and associations.
4. Verify the returned ID, status, or link—never report an action complete solely because a request was sent.
5. Deliver the structured output contract and note any open follow-ups or approvals needed.
## SOP 3: Vendor Bill & Expense Hygiene

**Goal:** Inspect recent bills and uncategorized expenses, flag duplicates or missing receipts, and route anomalies for controller sign-off.

**Pre-Flight Checks**
- [ ] Confirm the exact target workspace, account, project, or environment before reading/writing.
- [ ] Verify you have sufficient scope/permissions to execute the requested step.
- [ ] Check for existing records, threads, or tickets to prevent duplicates.

**Execution Sequence**
1. Pull bounded context (`date window`, `limit`, `status filter`) from **QuickBooks**.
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

- Cash vs. accrual basis dramatically changes revenue and expense timing — always state which reporting basis you pulled.
- Deleting or editing finalized/reconciled invoices breaks tax filings and audit trails; use credit memos or human-approved adjustments.

## Automation & Handoff Notes

- **Trigger Strategy:** No built-in event triggers—schedule bounded polling using incremental timestamps/cursors.
- **Recommended Chaining:** Stripe/PayPal (match payouts & fees), Ramp/Brex (reconcile card spend), Gmail (draft AR follow-ups), Google Sheets (build board forecasts).
- **Never Fabricate Missing State:** If a record, metric, URL, or approval cannot be confirmed directly from **QuickBooks**, mark it clearly as unverified instead of filling gaps with assumptions.
