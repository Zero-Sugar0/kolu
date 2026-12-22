# Watch a page for a change

Use when the owner wants to know when a price, a stock level or a status changes.

1. `chusky_create_tab` with the page, then `chusky_extract` the value to watch. Record the value and the time you read it.
2. Set up a recurring check with the timer tools, at the interval the owner asked for. Each check reopens the page and extracts the same value.
3. When the value changes, tell the owner the old value, the new value and the time, and stop the watch if they asked for a single alert.
4. If the page cannot be read, report that. Do not treat a failed read as "no change".

Pitfall: a page that changes its layout reads as a missing value. Report a missing value as a failure, never as an unchanged one.
