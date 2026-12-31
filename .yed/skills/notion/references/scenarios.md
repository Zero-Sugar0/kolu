# Notion scenarios

How a careful operator uses Notion as the business's working surface: the SOPs, the pipeline, the meeting notes and the client pages.

## 1. Turn a call into a client page

After a discovery call, the owner wants the notes in the client's page.

1. Find the client page with `NOTION_SEARCH_NOTION_PAGE`. If it does not exist, create one with `NOTION_CREATE_NOTION_PAGE` under the Clients page.
2. Write the summary with `NOTION_APPEND_TEXT_BLOCKS`: what they want, what they said about budget and timing, what was agreed, what is next.
3. Add the commitments as to-dos with `NOTION_APPEND_TASK_BLOCKS`, each with an owner.
4. Link the call summary and the follow-ups from the CRM record.

## 2. A standing pipeline database

The business tracks leads in a Notion database with Status, Owner, Next step and Due date.

1. `NOTION_FETCH_DATABASE` to read the schema and the exact option names. Do not guess them.
2. New lead from an email: `NOTION_INSERT_ROW_DATABASE` with the properties, Status set to the first stage.
3. Each morning, `NOTION_QUERY_DATABASE_WITH_FILTER` for rows where Due date is today or earlier and Status is not Done. That list is the owner's morning list.
4. When a deal moves, update the row's properties. Keep the stage names exactly as the schema has them.

## 3. Write a weekly report page from a template

1. Find the template with `NOTION_SEARCH_NOTION_PAGE`.
2. `NOTION_DUPLICATE_PAGE` into the Reports parent, with the week's title.
3. `NOTION_GET_PAGE_MARKDOWN` to read the template, then fill each section with the week's numbers from the reports and the ledger.
4. Put the sources and dates under each number so the owner can check them.

## 4. Update an SOP after a change

The owner changes the callout policy and the SOP is out of date.

1. `NOTION_GET_PAGE_MARKDOWN` to read the SOP.
2. Use `NOTION_UPDATE_BLOCK` for a single sentence that changed. Use `NOTION_REPLACE_PAGE_CONTENT` with `dry_run` first and `create_backup` for a rewrite.
3. Add a dated line at the top: what changed and why. Do not silently rewrite history.
4. Tell the team (Slack or email) where the change is.

## 5. Find what the business decided

The owner asks "what did we decide about pricing for installs?"

1. `NOTION_SEARCH_NOTION_PAGE` with "pricing install".
2. Read the most recent matching page with `NOTION_GET_PAGE_MARKDOWN`.
3. Quote the decision and the date. If two pages disagree, say so and ask which is current.

## 6. Comment on a page for a teammate

1. Read the page and any open comments with `NOTION_FETCH_COMMENTS`.
2. Add the comment with `NOTION_CREATE_COMMENT` on the page, mentioning the person by name, with the one thing they need to decide.
