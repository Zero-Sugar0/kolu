# Clean and merge messy spreadsheets

Use when a spreadsheet or several CSV files are too messy or too large for chat.

1. Put the files in `/workspace` with `sandboxWriteFile`, or confirm they are already there with `sandboxListFiles`.
2. Look before you change: read the first rows and the column headers with `sandboxReadFile`, and count the rows.
3. Write a script that does the cleaning: trim spaces, unify dates and currency, remove exact duplicates, and merge on the key column. Write the cleaned file as a new file. Never overwrite the original.
4. Run it with `sandboxRun`. Compare the row counts before and after, and explain every row that was removed and why.
5. Share the cleaned file with `sandboxFileLink`.

Pitfall: a key that looks the same but differs in case or spacing merges the wrong rows. Normalise the key first, and say so.
