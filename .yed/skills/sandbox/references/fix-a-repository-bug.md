# Fix a bug in a repository

Use when the owner gives you a repository and a bug to fix.

1. `sandboxCloneRepo` with the `https://` URL. Work inside the clone under `/workspace`.
2. Reproduce the bug first with `sandboxRun`, so you know it fails before you change anything.
3. Read the code around it with `sandboxReadFile` and `sandboxSearchFiles`. Change the smallest thing that fixes it with `sandboxEditFile`.
4. Run the tests and the type check with `sandboxRun`. Read the output. A passing run is the evidence, not your reading of the code.
5. Report what the bug was, what you changed, and the test result. Do not push, merge or open a pull request unless the owner asks, and only with their approval.

Pitfall: never print or commit a token found in the repository or its environment.
