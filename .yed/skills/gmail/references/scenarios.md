# Gmail examples

Find each Gmail action with the composio-apps discovery workflow. Search in plain language, check the schema, then run it. Read the full thread before any reply.

## Owner asks: a customer emailed about Saturday 2pm and bringing a dog

1. Search Gmail for that thread and read the whole conversation.
2. Look up hours and pet policy with `knowledgeSearch`. Do not guess.
3. Draft a reply in the same thread. Match the sender's tone and answer every question.
4. If the approval mode allows the send, send the reply. If not, leave the draft and ask the owner.
5. Label the thread Replied or Waiting on owner.

## Owner asks: remind me Monday to call them back

This is not a Gmail job. Use `timerSet` and `createTask`. Put the person, number, and thread link in the reminder.

## Owner asks: chase mail nobody answered

1. Search sent mail from the last two weeks with no reply.
2. Confirm no reply arrived on another thread or in Slack.
3. Draft one short nudge in the same thread. One nudge, then a task.
4. Sends follow the approval mode.

## Owner asks: a PDF invoice arrived as an attachment

1. Search Gmail for the message with the PDF.
2. Download and read the amount, vendor, and due date.
3. Create a task with the due date. Do not enter or pay the bill until the owner approves.

## Owner asks: trash this thread / delete this mail

Trash and delete follow the approval mode. Prefer trash over permanent delete. Confirm the exact messages first.

## Gotchas

- Search snippets miss attachments and the bottom of quoted threads.
- Confirm To, CC, and BCC on reply versus reply-all.
- Two contacts can share a first name. Confirm the address before a first send.
