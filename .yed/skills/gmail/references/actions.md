# Gmail actions

The exact Gmail actions, what each is for, and what to check first. Slugs are from the Composio Gmail toolkit.

## Read the mailbox

| Job | Action | Notes |
| --- | --- | --- |
| Find mail by sender, subject, date, label or free text | `GMAIL_FETCH_EMAILS` | The main search. Pass a Gmail query in `query` (for example `from:acme.com newer_than:7d is:unread`). Use `label_ids` for folders. Page with `page_token`. Max 500 per page. |
| Find threads (a conversation, not single messages) | `GMAIL_LIST_THREADS` | Use when the question is about a conversation. Same query syntax. |
| Read a whole conversation | `GMAIL_FETCH_MESSAGE_BY_THREAD_ID` | Always read the full thread before you draft a reply. The commitments you need are usually in an earlier message. |
| Read one message | `GMAIL_FETCH_MESSAGE_BY_MESSAGE_ID` | Use when you have the ID. |
| Download an attachment | `GMAIL_GET_ATTACHMENT` | Needs `message_id`, `attachment_id` and `file_name`. Large files: link them from Drive instead. |
| Find what changed since last check | `GMAIL_LIST_HISTORY` | Incremental sync from a history ID. Use it to pick up new mail without rereading the inbox. |
| Confirm the mailbox address | `GMAIL_GET_PROFILE` | Returns the address and totals. Use it to know which mailbox you are reading. |
| Look up a person in contacts | `GMAIL_SEARCH_PEOPLE`, `GMAIL_GET_CONTACTS` | Use to confirm a name and address before a first send. |

## Write and send

| Job | Action | Notes |
| --- | --- | --- |
| Draft a new email | `GMAIL_CREATE_EMAIL_DRAFT` | Draft first for anything a customer will read. Set `thread_id` to draft inside a conversation. |
| Reply inside a thread | `GMAIL_REPLY_TO_THREAD` | Quotes the thread. Needs at least one recipient (`recipient_email`, `cc` or `bcc`). Use after the approval mode allows the send. |
| Send a draft that already exists | `GMAIL_SEND_DRAFT` | The draft must already have recipients. Check the draft with `GMAIL_GET_DRAFT` first. |
| Send a new email now | `GMAIL_SEND_EMAIL` | Sends immediately. Gated by the approval mode. |
| Forward | `GMAIL_FORWARD_MESSAGE` | Needs `message_id` and `recipients`. Add a short note in `additional_text`. |
| List or edit drafts | `GMAIL_LIST_DRAFTS`, `GMAIL_GET_DRAFT`, `GMAIL_DELETE_DRAFT` | Deleting a draft is permanent. |

## Organise

| Job | Action | Notes |
| --- | --- | --- |
| Label a message | `GMAIL_ADD_LABEL_TO_EMAIL` | Add or remove label IDs on one message. Use label IDs, not names. Read them with `GMAIL_LIST_LABELS`. |
| Label a whole thread | `GMAIL_MODIFY_THREAD_LABELS` | Use for triage: "Needs reply", "Waiting on customer", "Done". |
| Create a label | `GMAIL_CREATE_LABEL` | Create the triage labels once, then reuse them. |
| Bulk label or archive | `GMAIL_BATCH_MODIFY_MESSAGES` | Bulk changes in one call. The API limit is 1,000 messages per batch. |
| Move to Trash (recoverable) | `GMAIL_MOVE_TO_TRASH`, `GMAIL_MOVE_THREAD_TO_TRASH` | Use these, not the delete actions. |
| Filters | `GMAIL_LIST_FILTERS`, `GMAIL_CREATE_FILTER` | Use only when the owner asks for a standing rule. |
| Vacation reply | `GMAIL_GET_VACATION_SETTINGS` | Read before you tell the owner what the auto-reply says. |

## Permanent delete (gated, rarely needed)

`GMAIL_DELETE_MESSAGE`, `GMAIL_DELETE_THREAD`, `GMAIL_BATCH_DELETE_MESSAGES`. These bypass Trash and cannot be undone. Use them only when the owner asks for permanent deletion, and confirm the exact messages first.

## Search syntax that works

- `from:name@company.com`, `to:`, `subject:"quote approved"`
- `has:attachment filename:pdf newer_than:30d`
- `is:unread label:inbox`, `is:starred`
- `after:2026/12/01 before:2026/12/31`
- Combine with spaces. Quote phrases.
