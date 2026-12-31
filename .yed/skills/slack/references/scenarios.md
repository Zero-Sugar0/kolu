# Slack examples

Find each Slack action with the composio-apps discovery workflow. Search by job, such as "find a Slack channel by name" or "send a Slack channel message". Channels are used by ID. Find the ID first.

## Owner asks: post the day's jobs summary to #ops every morning

1. Find the ops channel ID once and store it in memory.
2. Build the summary from today's calendar and `listTasks`.
3. Post a short channel message. Sending follows the approval mode, including a named channel.
4. For a recurring post, use `timerRecurring` on the yed side. Do not use a Slack reminder for a team message.

## A technician asks in a thread whether a part is in stock

1. Read the full thread, not only the top-level message.
2. Check the inventory source. If it is not connected, say so and tag the owner.
3. Reply in the thread, not in the channel. The reply follows the approval mode.

## Owner asks: find what a team member said last week

Search messages in that channel, read the matching thread, and answer with the date, person, and quote.

## A customer complaint lands in #support

Notify the owner with `notifyOwner`. Do not reply to the customer from Slack. Create a task for the person who owns the job.

## Owner asks: add Sam to #crew and #ops, and say hi

Find Sam's user ID, invite to each channel after approval, then post a short welcome.

## Gotchas

- Top-level history omits thread replies.
- Prefer a thread reply over `@channel` or `@here`.
- Confirm public versus private before sharing money, HR, or customer details.
