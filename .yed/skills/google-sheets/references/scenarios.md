# Google Sheets scenarios

Sheets is the working surface for prices, job logs, stock and the monthly numbers. Each case starts with reading the header and ends with a check that the write landed where it should.

## 1. Log a finished job

The owner says: "Log the Patel job, $640, done today."

1. `GOOGLESHEETS_GET_SHEET_NAMES` to confirm the jobs tab name.
2. `GOOGLESHEETS_VALUES_GET` for the header row only, so the columns are matched by name, not by guess.
3. `GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND` with the row in header order: date, customer, job, amount, status.
4. Read the new row back to confirm it landed in the right place.

## 2. Update the price list

1. Read the price list with `GOOGLESHEETS_VALUES_GET`.
2. Show the owner the rows that will change, with old and new prices.
3. On approval, `GOOGLESHEETS_UPSERT_ROWS` keyed on the item code. That updates existing items and adds new ones without touching the rest.
4. Note the change date in a column the owner uses, if one exists.

## 3. Monthly totals by customer

1. `GOOGLESHEETS_QUERY_TABLE` (or `GOOGLESHEETS_EXECUTE_SQL`) for the month: customer, sum of amount.
2. Check the total against the ledger (QuickBooks or Stripe) before you report it.
3. If it differs, show the difference and the likely cause (a refund, an unpaid job) instead of the total alone.

## 4. Find the row for an invoice

1. `GOOGLESHEETS_LOOKUP_SPREADSHEET_ROW` with the invoice number.
2. If nothing matches, say so. Do not create a new row to fill the gap.

## 5. Stock count after a delivery

1. Read the stock tab.
2. Add the delivery quantities with `GOOGLESHEETS_UPSERT_ROWS` keyed on SKU. Show the owner the new counts first if the change is large.
3. Flag any item under its reorder level in a task for the owner.

## 6. Export a page for the accountant

1. `GOOGLESHEETS_EXPORT_SHEET_AS_PDF` for the summary tab.
2. Send the PDF through Gmail or Outlook, as a draft for the owner to approve.
