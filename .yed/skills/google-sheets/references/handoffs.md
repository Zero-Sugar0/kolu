# Google Sheets and yed's own tools

Sheets holds the working numbers. yed's native tools hold the decisions, the reminders and the reports the owner reads.

## Reports

- A report that needs to be read, not edited: `showDashboard` for live numbers, or `createPdfDocument` for a snapshot.
- A spreadsheet the owner will edit: `createSpreadsheet` in yed, or a Sheets file here if the team already lives in Google.
- Keep one source tab and let reports read from it, so there is one place to correct a number.

## Reminders and tasks

- A row that needs follow-up (an unpaid job, an item below reorder): `createTask` with the row reference.
- A monthly close or a stock count on a date: `timerRecurring`.

## Approvals

| Sheets action | Rule |
| --- | --- |
| Reads, lookups, queries, exports to PDF (read only) | Run freely. |
| Appending a row to a log the owner uses | Run when the owner asked for the entry. |
| Overwriting, upserting, clearing, sorting | Show the change first, then run once approved. Large changes ask. |
| `GOOGLESHEETS_ADD_SHEET`, `GOOGLESHEETS_CREATE_GOOGLE_SHEET1` | Run when asked. Naming matters: name the file clearly. |
| Deleting or renaming the owner's tabs | Ask. Not in the normal flow. |

## Owner notices

`notifyOwner` when a total does not match the ledger, when a stock level is below reorder, or when a price in the sheet differs from the price the customer was quoted.

## The ledger rule

A number that also lives in QuickBooks or Stripe is checked against that system before it is reported. The sheet is a working copy, not the book of record.
