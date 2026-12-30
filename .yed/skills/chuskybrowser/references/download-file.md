# Download a file from a site

Use when the owner needs a file a website offers, such as an invoice, a statement or a report.

1. `chusky_create_tab` with the page, then `chusky_snapshot` to find the download control. Use `chusky_links` when the file is a plain URL.
2. Activate it with `chusky_click`. Wait with `chusky_wait` if the file takes a moment.
3. Confirm the file arrived with `chusky_list_downloads` for the tab. Note its name and size.
4. If the file needs a sign-in, follow the sign-in steps in the main file.
5. Tell the owner the file name, and how to get it. Do not open or share a file that is not the one they asked for.

Pitfall: a download control on a page can open a different file than its label says. Check the name the download gives.
