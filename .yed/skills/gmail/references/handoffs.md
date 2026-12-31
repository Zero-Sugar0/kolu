# Gmail and yed

- Reminders: `timerSet`. Deadlines: `createTask`. Calls: `calendarAdd`.
- A promise in mail is tracked with `followupList`.
- Urgent money, legal, or complaint mail: `notifyOwner`, do not send.
- Read `brand-voice` before a customer draft.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. Trash or delete asks first. Cold email to people who have not written always asks.

After a send or label change, record the thread ID on the task.
