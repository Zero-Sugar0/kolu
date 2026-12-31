# Google Sheets and yed

- A report the owner will read: `showDashboard` or `createPdfDocument`.
- A spreadsheet the owner will edit: `createSpreadsheet`, or Sheets if the team already lives there.
- Follow-up on a row: `createTask`. Recurring close or stock count: `timerRecurring`.
- A total that does not match the ledger: `notifyOwner`.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. Overwrites, clears, sorts, and tab deletes ask first. A number that also lives in QuickBooks or Stripe is checked there before it is reported.
