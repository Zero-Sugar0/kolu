# Asana and yed

- Team work on the board: Asana.
- Owner to-dos: `createTask` and `listTasks`.
- Multi-step outcome: `createPlan`, with the Asana project linked in the notes.
- Due date is not a reminder. For the owner, `timerSet` the morning before.
- A job past its customer date: `notifyOwner`.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. Deletes, assignee changes on someone else's task, and attaching a customer's personal document ask first. Asana is internal. Keep the customer reply in the mail thread.
