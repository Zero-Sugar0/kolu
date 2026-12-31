# Slack and yed

- A customer or owner decision: `notifyOwner`, not a Slack post.
- A team task: `createTask`, then a short Slack note with the task reference.
- Owner reminders: `timerSet`. Slack reminders only when the person lives in Slack.
- Customer conversations stay in the CRM or inbox.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. Posting to a named channel follows that same mode. Channel creates, invites, and message deletes ask first. A DM to a customer is never a Slack action.

Keep channel IDs and owners of each area in memory.
