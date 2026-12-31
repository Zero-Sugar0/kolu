# Outlook actions

The Outlook (Microsoft 365 mail and calendar) actions through Composio. Slugs are from the Composio Outlook toolkit. Most of the mail rules mirror Gmail; the differences are in drafts, the calendar and the tenant settings.

## Read mail

| Job | Action | Notes |
| --- | --- | --- |
| List recent messages | `OUTLOOK_LIST_MESSAGES` | Good for "what came in today". |
| Search | `OUTLOOK_QUERY_EMAILS`, `OUTLOOK_SEARCH_MESSAGES` | `OUTLOOK_SEARCH_MESSAGES` is free text. `OUTLOOK_QUERY_EMAILS` filters by sender, subject or date. |
| One message | `OUTLOOK_GET_MESSAGE` | Use the message ID from a search. Read the full body before you reply. |
| Counts | `OUTLOOK_COUNT_MESSAGES` | For "how many unread" style questions, without pulling every message. |

## Draft and send

| Job | Action | Notes |
| --- | --- | --- |
| New draft | `OUTLOOK_CREATE_DRAFT` | Draft first for anything a customer will read. |
| Reply draft | `OUTLOOK_CREATE_DRAFT_REPLY` (uses `message_id`), `OUTLOOK_CREATE_REPLY_ALL_DRAFT`, `OUTLOOK_CREATE_ME_REPLY_DRAFT` | Use the reply-all version only when every recipient needs the answer. |
| Forward | `OUTLOOK_FORWARD_MESSAGE` | Add a short note above the forwarded text. |
| Send a new message | `OUTLOOK_SEND_EMAIL` | Returns no details (HTTP 202). Confirm by looking in Sent Items with a search if you need proof. Gated. |
| Send a draft | `OUTLOOK_SEND_DRAFT` | Returns the message and conversation IDs. Save them in the task record. |

Editing the subject, body or recipients of a message that is not a draft will need the Mail-Advanced permission from 31 December 2026. Some tenants also need admin consent. If an edit fails with a permission error, check the tenant, then tell the owner.

## Organise

| Job | Action | Notes |
| --- | --- | --- |
| Folder | `OUTLOOK_CREATE_MAIL_FOLDER` | Create once; reuse. |
| Move messages | `OUTLOOK_BATCH_MOVE_MESSAGES` | Use for the "Waiting" or "Done" folders. Check the schema for the message-ID input. |
| Bulk message changes | `OUTLOOK_BATCH_UPDATE_MESSAGES` | Change many messages in one call. Check the schema for which fields it can set. |

## Calendar

| Job | Action | Notes |
| --- | --- | --- |
| Create an event | `OUTLOOK_CALENDAR_CREATE_EVENT` (needs `subject`, `start_datetime`, `end_datetime`, `time_zone`) | Always pass the time zone. Outlook will assume its own default otherwise. |
| Create in a named calendar | `OUTLOOK_CREATE_CALENDAR_EVENT_IN_CALENDAR` | For a shared or team calendar. |
| Create on the signed-in user's calendar | `OUTLOOK_CREATE_ME_EVENT` | The default for most owner requests. |
| What is on the calendar | `OUTLOOK_GET_CALENDAR_VIEW` | Use this for a date window; it expands recurring events. |
| One event | `OUTLOOK_GET_EVENT` | Read attendees and the body before you change it. |
| Change an event | `OUTLOOK_UPDATE_CALENDAR_EVENT` | Partial change. Check the attendees list is still complete. |
| Accept or decline | `OUTLOOK_ACCEPT_EVENT` | Use when the owner has agreed to a meeting invitation. |
| Cancel | `OUTLOOK_CANCEL_EVENT` | Organiser only. Notifies attendees. Ask first. |
| Delete | `OUTLOOK_DELETE_EVENT` | Gated. |

## Contacts

`OUTLOOK_CREATE_CONTACT` adds a contact. Search for the contact first, so the same person is not created twice.

## Watch out for

- `OUTLOOK_LIST_CALENDAR_EVENTS` and `OUTLOOK_UPDATE_EVENT` are not in this toolkit. Use `OUTLOOK_GET_CALENDAR_VIEW` and `OUTLOOK_UPDATE_CALENDAR_EVENT`.
- Times without a time zone are a common source of an event at the wrong hour. Always set it.
- A 401 means the owner's Microsoft connection needs renewing. Share the connect link.
