# Check an order or delivery status

Use when the owner asks where an order, a return or a delivery is. This is read-only: it never buys anything.

1. `chusky_create_tab` with the retailer's order page. Keep the `tabId`.
2. If it asks you to sign in, follow the sign-in steps in the main file. Do not ask for the password in chat.
3. Read the status with `chusky_extract` for the order number, status and delivery date, or `chusky_snapshot` if the layout is unusual.
4. Report the status in one or two sentences, with the date it was checked.
5. `chusky_close_tab` when done.

Pitfall: a page can show an old status from a cached view. Say when you checked it, and check again if the owner needs it to be current.
