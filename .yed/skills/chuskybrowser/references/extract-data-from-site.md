# Pull data from a site

Use when the owner needs figures or a list from a website, such as prices, listings or a directory.

1. `chusky_create_tab` with the page. Check `chusky_page_state` for a login wall or a captcha first.
2. Use `chusky_extract` for the exact fields you need. Ask for specific text, not the whole page. For a table, take `chusky_snapshot` to get the table id, then page with `chusky_table_rows`. Use `chusky_links` when you only need URLs.
3. If the list runs over several pages, move on with `chusky_click` on the next-page control, then extract again. Count the pages as you go.
4. Put the results in a table, and state how many items you read and how many pages.
5. If you could not read some items, say which ones and why. Do not fill gaps with guesses.

Pitfall: a site that changes its layout partway through a list gives a mixed result. Check the first and last items match what you expect.
