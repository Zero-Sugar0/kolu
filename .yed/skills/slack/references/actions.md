# Slack actions

The exact Slack actions, what each is for, and what to check first. Slugs are from the Composio Slack toolkit page.

## Read the workspace

| Job | Action | Notes |
| --- | --- | --- |
| Find a channel | `SLACK_FIND_CHANNELS`, `SLACK_LIST_ALL_CHANNELS`, `SLACK_LIST_CONVERSATIONS` | Confirm public vs private before sharing anything sensitive. |
| Read channel history | `SLACK_FETCH_CONVERSATION_HISTORY` | Top-level history omits thread replies. Fetch the thread separately. |
| Read a thread | `SLACK_FETCH_MESSAGE_THREAD_FROM_A_CONVERSATION` | Use after history when the answer is in the replies. |
| Search messages | `SLACK_SEARCH_MESSAGES` | Use a bounded query. Do not dump the whole workspace. |
| Find a person | `SLACK_FIND_USERS`, `SLACK_FIND_USER_BY_EMAIL_ADDRESS`, `SLACK_LIST_ALL_USERS` | Confirm the user id before a DM. |
| Read a file | `SLACK_DOWNLOAD_SLACK_FILE`, `SLACK_LIST_FILES_WITH_FILTERS_IN_SLACK` | Download only the file the task needs. |
| Workspace info | `SLACK_FETCH_TEAM_INFO`, `SLACK_GET_WORKSPACE_SETTINGS` | Use to confirm which workspace you are in. |

## Writes (follow the approval mode)

| Job | Action | Notes |
| --- | --- | --- |
| Post a message | `SLACK_SEND_MESSAGE` | Ask first. Provide `markdown_text` or `blocks`, not both. Duplicate calls post twice. |
| Schedule a message | `SLACK_SCHEDULE_MESSAGE` | Ask first. |
| Edit a message | `SLACK_UPDATES_A_SLACK_MESSAGE` | Ask first when the original was already seen. |
| Delete a message | `SLACK_DELETES_A_MESSAGE_FROM_A_CHAT` | Ask first. |
| Add a reaction | `SLACK_ADD_REACTION_TO_AN_ITEM` | A reaction is visible to the channel. Follow the approval mode for outward actions. |
| Invite someone to a channel | `SLACK_INVITE_USER_TO_CHANNEL`, `SLACK_INVITE_USERS_TO_A_SLACK_CHANNEL` | Ask first. |
| Create a channel | `SLACK_CREATE_CHANNEL` | Ask first. |
| Archive or delete a channel | `SLACK_ARCHIVE_CONVERSATION`, `SLACK_DELETE_CHANNEL` | Ask first. Prefer archive. |

## More actions (phase 2)

Confirmed on the Composio Slack toolkit page. Check the schema before the first use.

| Job | Action | Notes |
| --- | --- | --- |
| Permalink for a message | `SLACK_RETRIEVE_MESSAGE_PERMALINK_URL` | Use when a task needs a stable link. |
| Unread messages from a person | `SLACK_GET_UNREAD_MESSAGES_FROM_USER` | Read-only catch-up. |
| Channel bookmarks | `SLACK_LIST_CHANNEL_BOOKMARKS`, `SLACK_ADD_CHANNEL_BOOKMARK` | Adding a bookmark is a write. |
| User presence and DND | `SLACK_GET_USER_PRESENCE`, `SLACK_GET_USER_DND_STATUS` | Read before pinging someone who asked not to be disturbed. |
| Join a conversation | `SLACK_JOIN_AN_EXISTING_CONVERSATION` | Needed before posting in some channels. |
| Leave a conversation | `SLACK_LEAVE_A_CONVERSATION`, `SLACK_LEAVE_CONVERSATION` | Ask first. |
| Create a reminder | `SLACK_CREATE_A_REMINDER` | Prefer yed `timerSet` unless the owner asked for a Slack reminder. |
| Delete a reminder | `SLACK_DELETE_REMINDER` | Ask first. |
| Upload a file | `SLACK_ADD_REMOTE_FILE`, `SLACK_COMPLETE_EXTERNAL_FILE_UPLOAD` | Ask first when the file goes to a channel or DM. |
| Delete a file | `SLACK_DELETE_FILE` | Ask first. |

`SLACK_CHAT_POST_MESSAGE` is the older post action. Use `SLACK_SEND_MESSAGE` for new posts.
