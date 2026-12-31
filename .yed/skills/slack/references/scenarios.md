# Slack scenarios

Slack is where the team talks fast. The agent's job is to keep the right people informed without flooding channels.

## 1. Post a daily update to the ops channel

The owner asks: "Post the day's jobs summary to #ops every morning."

1. Find the channel ID with `SLACK_FIND_CHANNELS` for `ops`, once. Store the ID in memory so later runs skip the lookup.
2. Build the summary from the calendar (today's visits) and the task list (`listTasks`).
3. Post with `SLACK_CHAT_POST_MESSAGE` and `markdown_text`. Keep it to what the team must act on: visits with times, parts to collect, anything overdue.
4. For a recurring post, use `timerRecurring` on the owner's side and the post on each run. Do not rely on a Slack reminder for a team message.

## 2. Someone asks a question in a thread

A technician asks in a thread: "Is the Rheem part in stock?"

1. Fetch the full thread with `SLACK_FETCH_MESSAGE_THREAD_FROM_A_CONVERSATION` so you know what has already been said.
2. Check stock in the inventory source the business uses. If it is not connected, say so in the thread and tag the owner.
3. Reply in the thread with `thread_ts`, not in the channel.

## 3. Find what a team member said last week

1. `SLACK_SEARCH_MESSAGES` with the topic and `in:channel`.
2. Read the matching thread, not only the single message.
3. Answer with the date, the person and the quote. Link the message if the owner asks for a link.

## 4. A customer's issue reaches Slack

A message in #support says a customer is angry about a delay.

1. Read the thread.
2. Notify the owner with a one-line summary and the channel link. Use `notifyOwner`. Do not reply to the customer from Slack.
3. Create a task for the person who owns the job, with the customer's name and the deadline.

## 5. Welcome a new hire

The owner says: "Add Sam to #crew and #ops, and say hi."

1. `SLACK_FIND_USER_BY_EMAIL_ADDRESS` or `SLACK_FIND_USERS` to get Sam's user ID. Ask the owner if two people match.
2. `SLACK_INVITE_USERS_TO_A_SLACK_CHANNEL` for each channel.
3. Post a short welcome in #crew, mentioning Sam by ID.

## 6. Schedule a message for later

"Remind the crew at 7 tomorrow to bring the ladder."

1. `SLACK_SCHEDULE_MESSAGE` to the channel ID at 07:00 owner time.
2. Confirm with `SLACK_LIST_SCHEDULED_MESSAGES` that it is queued.
