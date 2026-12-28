# Fill in a form, with approval before it is sent

Use when the owner wants a web form completed, such as a booking, a request or an application.

1. `chusky_create_tab` with the form's URL, then `chusky_snapshot` to see every field.
2. Fill the fields the owner gave you with `chusky_type` and `chusky_select`. Use `chusky_press` for Tab, Enter, or Escape when a field needs a key. Use only values the owner gave; never invent an answer.
3. Take a `chusky_screenshot` of the filled form and send it to the owner, with the list of anything you could not fill.
4. Wait for the owner's explicit yes before pressing submit. Do not submit on your own, even if every field is filled.
5. After submit, read the confirmation with `chusky_page_state` and report it. Keep the reference number if there is one.

Pitfall: a form that needs a code, a captcha or a card goes to a handoff. Do not try to answer it yourself.
