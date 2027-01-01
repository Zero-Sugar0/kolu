# Outlook actions

The exact Outlook actions, what each is for, and what to check first. Slugs are from the Composio Outlook toolkit page.

## Read mail and calendar

| Job | Action | Notes |
| --- | --- | --- |
| Search mail | `OUTLOOK_QUERY_EMAILS`, `OUTLOOK_SEARCH_MESSAGES`, `OUTLOOK_LIST_MESSAGES` | Read the full thread before a reply. Outlook results are often under `data.value`. |
| Read one message | `OUTLOOK_GET_MESSAGE` | Use when you have the id. |
| List folders | `OUTLOOK_LIST_MAIL_FOLDERS`, `OUTLOOK_LIST_MAIL_FOLDER_MESSAGES` | Use folder ids, not display names, on later calls. |
| Search people | `OUTLOOK_SEARCH_PEOPLE` | Confirm the address before a first send. |
| Read calendar | `OUTLOOK_GET_CALENDAR_VIEW`, `OUTLOOK_SEARCH_EVENTS`, `OUTLOOK_GET_EVENT` | Check free/busy before proposing a time. |
| Mailbox settings | `OUTLOOK_GET_MAILBOX_SETTINGS` | Read before changing automatic replies. |

## Writes (follow the approval mode)

| Job | Action | Notes |
| --- | --- | --- |
| Draft a new email | `OUTLOOK_CREATE_DRAFT` | Draft first for anything a customer will read. |
| Draft a reply | `OUTLOOK_CREATE_DRAFT_REPLY`, `OUTLOOK_CREATE_REPLY_ALL_DRAFT` | Stay in the thread. Confirm To, CC, and BCC. |
| Send a draft | `OUTLOOK_SEND_DRAFT` | Ask first. Prefer this when you need the message id afterwards. |
| Send a new email now | `OUTLOOK_SEND_EMAIL` | Ask first. Graph returns 202 with no message id. Create a draft first if you need the id. |
| Reply now | `OUTLOOK_REPLY_EMAIL` | Ask first. |
| Forward | `OUTLOOK_FORWARD_MESSAGE` | Ask first. |
| Move messages | `OUTLOOK_BATCH_MOVE_MESSAGES` | A bulk move is a write. Confirm the folder. |
| Create a calendar event | `OUTLOOK_CALENDAR_CREATE_EVENT`, `OUTLOOK_CREATE_CALENDAR_EVENT` | Ask first when the event invites other people. |
| Cancel or delete an event | `OUTLOOK_CANCEL_EVENT`, `OUTLOOK_DELETE_CALENDAR_EVENT` | Ask first. |
| Delete mail | `OUTLOOK_DELETE_MESSAGE` | Ask first. Prefer move to Deleted Items when that action is available. |

## More actions (phase 2)

Confirmed on the Composio Outlook toolkit page. Check the schema before the first use.

| Job | Action | Notes |
| --- | --- | --- |
| Count messages | `OUTLOOK_COUNT_MESSAGES` | Use for a bounded unread or folder count. |
| Incremental mail sync | `OUTLOOK_GET_MAIL_DELTA` | Pick up new mail without rereading the mailbox. |
| Accept or decline an invite | `OUTLOOK_ACCEPT_EVENT`, `OUTLOOK_DECLINE_EVENT` | Ask first. The organizer is notified. |
| Create a contact | `OUTLOOK_CREATE_CONTACT` | Confirm the person does not already exist. |
| Mail rules | `OUTLOOK_CREATE_EMAIL_RULE`, `OUTLOOK_LIST_MAIL_FOLDER_MESSAGE_RULES` | Create a standing rule only when the owner asks. |
| Attach a file | `OUTLOOK_ADD_MAIL_ATTACHMENT`, `OUTLOOK_CREATE_ATTACHMENT_UPLOAD_SESSION` | Attach before send. Large files need an upload session. |
| Copy a message | `OUTLOOK_COPY_MESSAGE` | A copy is a write. |
| Create a folder | `OUTLOOK_CREATE_MAIL_FOLDER` | Create once, then reuse. |
