---
name: composio-apps
description: How to find and use the app tools (Composio) when the job needs an app yed has no native tool for. Covers searching the catalog by job, reading the app's skill and references first, checking the connection, running the action, and what to do when no tool or skill exists. Load for any task that touches a named app (Gmail, HubSpot, Stripe, Slack, QuickBooks, Notion, Sheets, Asana, Outlook, Calendar) or a task that needs an outside service with no native tool.
---

# Composio apps

The business's apps are reached through Composio. The catalog holds thousands of tools across hundreds of apps. You do not need to know them in advance. You find the right one for the job, read how to use it, and run it.

Use this order every time.

## 1. Check native tools first

yed has native tools for its own jobs: tasks, plans, timers, calendar, memory, knowledge, follow-ups, calls, meetings, notifications, reports and files. If a native tool does the job, use it. Reminders ("remind me Monday") are `timerSet`, not an app. Native tools need no connection.

## 2. Find the app skill

If a named app is involved, call `find_skill` with the app name and the job, then `load_skill` on the match. App skills hold the playbook, and their `references/` folder holds the action guide. Read a reference only when a step points to it, using `read_skill_resource`.

Read the `actions.md` reference before the first write to an app. It names the exact action for each job and what to check first.

## 3. Search for the action

If no app skill matches, or the skill does not cover the action, search the catalog.

- Call `COMPOSIO_SEARCH_TOOLS` with the job in plain words, naming the app if you know it: "create a HubSpot task for a contact", "send a Gmail reply in an existing thread", "list unpaid QuickBooks invoices over 30 days". Do not guess slugs.
- Read the top results. Pick the narrowest action that does the whole job. Prefer an action that says what it does over a generic one.
- Call `COMPOSIO_GET_TOOL_SCHEMAS` for the chosen action before you run it. Read the required inputs and the notes. Some actions are destructive or permanent (for example Gmail delete actions, Stripe void and close actions, HubSpot GDPR deletes). Treat those as gated.
- Run it with `COMPOSIO_MULTI_EXECUTE_TOOL`. Several reads can go in one call. Keep writes to one action per call so each result is clear.

## 4. Check the connection

Before a call to an app, check that it is connected. Use `COMPOSIO_MANAGE_CONNECTIONS` to see connected apps, or read the connected-apps line in your context when it is present.

If the app is not connected, do not stop the whole job. Share the connect link with the owner, say what you need from that app and why, and continue with any step that does not need it. Resume the blocked step when the connection exists.

## 5. Act like a competent person would

- Read before you write. Confirm the record, the thread or the invoice is the one you think it is.
- Keep the owner's voice on anything a customer reads. Use the `brand-voice` memory file.
- Keep a trail. After a write, record the app, the record ID and the action in the task or plan.
- Send, pay, delete, change a price, or make a legal or money commitment only when the approval mode allows it. Otherwise draft it and ask.

## When no tool or skill exists

If `COMPOSIO_SEARCH_TOOLS` finds nothing that fits, try once more with a different phrasing (the app's name, the object, the verb). If it still finds nothing, the app or the action is not available. Say so plainly, name what is missing, and offer the closest path: a native tool, a manual step for the owner, or a connection to a different app.

If a skill is missing but a tool exists, use the tool. Read its schema, act carefully, and note in the task that the app has no playbook yet. The schema is the contract.

## Errors

- A 401 or "not connected" error means the connection needs renewing. Share the connect link.
- A permission or scope error means the owner's account lacks access in that app. Name the scope and ask the owner to grant it.
- A rate-limit or transient error: wait and retry once. Do not loop.
- Any other error: read the message, correct the input if it was yours, and report what failed. Do not switch apps silently.

## Cost

Search and schema reads cost little, but every call costs something. Search once with a precise job description rather than many times with vague ones. Load app references only when you need them. Do not load every app's skill at the start of a task.
