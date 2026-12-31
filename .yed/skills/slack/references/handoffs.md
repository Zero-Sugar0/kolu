# Slack and yed's own tools

Slack is where the team reacts. yed's native tools are where the decision and the follow-through live.

## Routing

- Something a customer or the owner must decide: `notifyOwner`, not a Slack post.
- A team task with an owner and a date: `createTask`, then a short Slack post with the task reference.
- A reminder for the owner: `timerSet`.
- A reminder for a team member in Slack: `SLACK_CREATE_A_REMINDER`, only if the person lives in Slack.
- Customer conversations: they belong in the CRM or the inbox, not in a team channel. Link to them from Slack.

## Approvals

| Slack action | Rule |
| --- | --- |
| Read, search, list, find users and channels | Run freely. |
| Post in a team channel the owner named | Run. |
| Post in a customer-facing or public channel, or a message that goes to many people | Ask. |
| `SLACK_CREATE_CHANNEL`, `SLACK_INVITE_USERS_TO_A_SLACK_CHANNEL` | Ask. Changes who sees what. |
| `SLACK_DELETES_A_MESSAGE_FROM_A_CHAT` | Ask. |
| `SLACK_OPEN_DM` and any DM | Run only when the owner asked for it. A DM to a customer is never a Slack action. |

## Context

Keep the channel IDs, the team's channel purposes and the names of the people who own each area in memory. The first lookup is the slow one; after that, use the stored IDs.

## Summaries

When a Slack thread produces a decision, record it with `createPlan` or a task, and post the outcome back into the thread so the people in it see the result.
