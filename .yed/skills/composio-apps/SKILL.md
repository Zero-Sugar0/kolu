---
name: composio-apps
description: Discover and run connected-app actions through Composio. Use for Gmail, Google Sheets, Google Calendar, Slack, Outlook, Stripe, HubSpot, Notion, QuickBooks, Asana, or another connected app. Search for the action, read the schema, then execute. Load the matching app skill for worked examples. Native yed tools still come first for tasks, timers, memory, knowledge, and the yed calendar.
tools: composio
---

# Composio apps

Connected apps are reached through Composio. Do not keep a list of action names. Find the action at runtime, read its schema, then run it.

The yed meta tools are `COMPOSIO_SEARCH_TOOLS`, `COMPOSIO_GET_TOOL_SCHEMAS`, `COMPOSIO_MULTI_EXECUTE_TOOL`, and `COMPOSIO_MANAGE_CONNECTIONS`. `findTools` can also load a named tool.

## Discovery workflow

1. If a native yed tool does the job, use it. Reminders are `timerSet`. The yed calendar is `calendarAdd`. Tasks are `createTask`.
2. If a named app is involved, `find_skill` with the app name, then `load_skill`. Read that skill's `references/scenarios.md` for a worked example. Read a reference with `read_skill_resource`.
3. Check the connection. Use `COMPOSIO_MANAGE_CONNECTIONS`, or the connected-apps line in context. If the app is not connected, share the connect link and continue with steps that do not need it.
4. Search with `COMPOSIO_SEARCH_TOOLS` in plain language, naming the app: "list overdue QuickBooks invoices", "send a Slack channel message", "append rows to a Google Sheet". Do not guess slugs.
5. Read the top results. Pick the narrowest action that does the whole job.
6. Call `COMPOSIO_GET_TOOL_SCHEMAS` for that action. Fill only the required inputs. If a field is unclear, read a record first.
7. Run it with `COMPOSIO_MULTI_EXECUTE_TOOL`. Several reads can share a call. Keep writes to one action per call.
8. Re-read the record after a write. Report done only after the tool result and the re-read show the change.

If search finds nothing, try once more with the app name, the object, and the verb. If it still finds nothing, say so and offer a native tool or a manual step.

## Approvals

Sends, payments, refunds, and deletes follow the owner's approval mode and the doctrine in `lib/ai/doctrine.ts`. Draft first when the mode requires it. A queued action is not done.

## Errors

- 401 or not connected: share the connect link. Do not retry.
- Permission or scope: name the missing access and ask the owner to grant it.
- Rate limit: wait and retry once.
- Any other error: read the message, fix the input if it was yours, and report what failed.

Search once with a precise job. Load one app skill, not every app skill.
