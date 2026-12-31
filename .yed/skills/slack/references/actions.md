# Slack actions

The Slack actions for posting, reading threads, finding people and channels, and reminders. Slugs are from the Composio Slack toolkit.

## Before you post

- Channels must be referred to by ID. The org-wide token cannot resolve channel names, so find the ID first with `SLACK_FIND_CHANNELS` (needs a `query`) or `SLACK_LIST_ALL_CHANNELS`.
- People are mentioned by user ID. Find them with `SLACK_FIND_USERS` (by name) or `SLACK_FIND_USER_BY_EMAIL_ADDRESS` (needs the `users:read.email` scope).
- A post into a channel the bot is not in will fail. Use `SLACK_CREATE_CHANNEL` or `SLACK_INVITE_USERS_TO_A_SLACK_CHANNEL` only when the owner asks.

## Post and reply

| Job | Action | Notes |
| --- | --- | --- |
| Post to a channel | `SLACK_CHAT_POST_MESSAGE` | `channel` is required. Use `markdown_text` for formatting. |
| Reply in a thread | `SLACK_CHAT_POST_MESSAGE` with `thread_ts` | Keeps the reply under the original message. Without it, the reply lands in the channel and clutters it. |
| Post a message in one call (legacy path) | `SLACK_SEND_MESSAGE` | Use `SLACK_CHAT_POST_MESSAGE` where both exist. |
| Edit a message the bot posted | `SLACK_UPDATES_A_SLACK_MESSAGE` | Only edits its own message. |
| Delete a message | `SLACK_DELETES_A_MESSAGE_FROM_A_CHAT` | Only the poster can delete. Gated. |
| Schedule a post | `SLACK_SCHEDULE_MESSAGE`, `SLACK_LIST_SCHEDULED_MESSAGES` | Use for a team update the owner wants at a set time. |
| React to a message | `SLACK_ADD_REACTION_TO_AN_ITEM` | A reaction is a light acknowledgement. Use it when a full reply is not needed. |
| Upload a file | `SLACK_UPLOAD_OR_CREATE_A_FILE_IN_SLACK` | For a PDF or export the owner asked to share. |

## Read

| Job | Action | Notes |
| --- | --- | --- |
| Channel history | `SLACK_FETCH_CONVERSATION_HISTORY` | Top-level messages only. It does not return threaded replies. |
| A full thread | `SLACK_FETCH_MESSAGE_THREAD_FROM_A_CONVERSATION` | Needs `channel` and the parent `ts`. For a private channel the bot must be a member. |
| Search | `SLACK_SEARCH_MESSAGES`, `SLACK_ASSISTANT_SEARCH_CONTEXT` | `SLACK_ASSISTANT_SEARCH_CONTEXT` returns up to 20 results. Narrow with `in:channel` to save time. |
| Direct messages | `SLACK_OPEN_DM`, `SLACK_GET_UNREAD_MESSAGES_FROM_USER` | Read DMs only when the owner asked. |
| Channels | `SLACK_LIST_ALL_CHANNELS`, `SLACK_LIST_CONVERSATIONS` | Lists what the token can see. |
| People | `SLACK_LIST_WORKSPACE_USERS`, `SLACK_FIND_USERS` | Use to match a name to a user ID before you mention someone. |

## Reminders

`SLACK_CREATE_A_REMINDER` takes `text` and `time`. `SLACK_LIST_REMINDERS` shows the reminders already set. Prefer `timerSet` for the owner's own reminders; use Slack reminders only when the reminder should land in a person's Slack.

## Watch out for

- `SLACK_GET_CHANNEL_INFO` is not in this toolkit. Use `SLACK_FIND_CHANNELS` or the list actions.
- Every scope the action needs must be added to the Slack app. A missing scope returns `missing_scope` for that action only.
- `SLACK_FIND_USER_BY_EMAIL_ADDRESS` needs `users:read.email`. If it fails, search by name instead.
- Replies in threads on private channels need the bot to be a member of the channel.
