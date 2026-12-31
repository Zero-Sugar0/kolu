# Google Sheets actions

The Sheets actions for reading tables, adding rows, updating cells and building simple reports. Slugs are from the Composio Google Sheets toolkit. Sheets is where many small businesses keep their real books: price lists, job logs, stock counts. Treat it as a live ledger.

## Read

| Job | Action | Notes |
| --- | --- | --- |
| Read a range | `GOOGLESHEETS_VALUES_GET` | Use A1 notation, for example `Jobs!A1:H200`. Read the header row first, every time. |
| Read several ranges | `GOOGLESHEETS_BATCH_GET`, `GOOGLESHEETS_GET_BATCH_VALUES` | One call for several tabs. |
| Find a row | `GOOGLESHEETS_LOOKUP_SPREADSHEET_ROW` | Lookup by a key column, such as an invoice number. |
| Query like SQL | `GOOGLESHEETS_QUERY_TABLE`, `GOOGLESHEETS_EXECUTE_SQL` | Use for "total by customer this month". Check column letters first. |
| Tab names and metadata | `GOOGLESHEETS_GET_SHEET_NAMES`, `GOOGLESHEETS_GET_SPREADSHEET_INFO` | Use before you write to a tab you have not seen in this session. |
| Find a spreadsheet | `GOOGLESHEETS_SEARCH_SPREADSHEETS` | Search by name. If two match, ask the owner which one. |

## Write

| Job | Action | Notes |
| --- | --- | --- |
| Add rows to the bottom | `GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND`, `GOOGLESHEETS_APPEND_DIMENSION` | Use for a log or a new job. Appending never overwrites. |
| Overwrite a range | `GOOGLESHEETS_VALUES_UPDATE`, `GOOGLESHEETS_SPREADSHEETS_VALUES_UPDATE`, `GOOGLESHEETS_UPDATE_VALUES_BATCH` | Overwrites what is there. Read the range first and confirm it is the range you mean. |
| Insert or update by key | `GOOGLESHEETS_UPSERT_ROWS` | Updates the row with the matching key, or adds one. Use it for a contact or stock list that is keyed. |
| Clear cells | `GOOGLESHEETS_CLEAR_VALUES` | Clears contents, keeps formatting. Ask first. |
| Sort | `GOOGLESHEETS_SORT_RANGE` | Changes the order of the data. Ask first if formulas depend on row order. |
| Create a spreadsheet | `GOOGLESHEETS_CREATE_GOOGLE_SHEET1` | Name it clearly, for example "Jobs 2027". |
| Add a tab | `GOOGLESHEETS_ADD_SHEET` | Use for a new month or a new report. Do not rename or delete the owner's tabs. |
| Structural changes | `GOOGLESHEETS_BATCH_UPDATE` | Formatting, sheet properties, and other structure. Read the request shape first. |

## Charts and export

- `GOOGLESHEETS_CREATE_CHART` for a chart the owner wants in the sheet.
- `GOOGLESHEETS_EXPORT_SHEET_AS_PDF` to produce a PDF to send to the accountant or a customer.

## Watch out for

- Overwriting is the usual mistake. A range read followed by an update is safer than a blind write.
- Dates arrive as serial numbers in some reads. Convert them before you compare them.
- `GOOGLESHEETS_VALUES_UPDATE` and `GOOGLESHEETS_SPREADSHEETS_VALUES_UPDATE` both exist. Check the schema and pick one; do not mix them within one task.
