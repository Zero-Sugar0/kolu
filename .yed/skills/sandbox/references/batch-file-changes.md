# Change many files at once

Use when the same change must be made across many files, such as a rename, a replacement or a move.

1. Find the files first with `sandboxFindFiles` or `sandboxSearchFiles`. Count them and list the first few to the owner.
2. For a text change, use `sandboxReplaceText` on the matched files. Check one file by reading it with `sandboxReadFile` before doing the rest.
3. For a rename or move, use `sandboxMoveFile` one file at a time, and keep a list of old and new paths.
4. Run the project's tests or check after the change with `sandboxRun`.
5. Report the count changed, anything skipped, and any file that failed.

Pitfall: a broad search can match files you did not mean to change. If the match count is larger than the owner expects, stop and ask.
