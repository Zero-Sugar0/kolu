# Google Sheets examples

Find each Sheets action with the composio-apps discovery workflow. Search by job, such as "read a Google Sheets range" or "append rows to a Google Sheet". Treat the sheet as a live ledger. Read the header row before any write.

## Owner asks: log the Patel job, $640, done today

1. Find the spreadsheet and confirm the jobs tab name.
2. Read the header row so columns are matched by name.
3. Append one row in header order: date, customer, job, amount, status.
4. Read the new row back.

## Owner asks: update the price list

1. Read the price list.
2. Show the owner old and new prices.
3. After approval, update or insert by item code. Do not rewrite unrelated rows.
4. Note the change date if the sheet has that column.

## Owner asks: monthly totals by customer

1. Read the month's rows, or search for a totals or query action if the toolkit offers one.
2. Check the total against QuickBooks or Stripe before reporting it.
3. If it differs, show the gap and the likely cause.

## Owner asks: find the row for an invoice

Search or look up the invoice number. If nothing matches, say so. Do not create a row to fill the gap.

## Owner asks: export a page for the accountant

Export the summary tab to PDF, then draft the email. The send follows the approval mode.

## Gotchas

- Overwriting is the usual mistake. Read the range, then write.
- Dates can arrive as serial numbers. Convert them before comparing.
- Search by title before creating a new spreadsheet.
