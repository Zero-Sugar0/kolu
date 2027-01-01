# Outlook and yed

- Reminders: `timerSet`.
- Owner calendar block: `calendarAdd` for yed, or Outlook if the owner uses Outlook.
- Follow-up on a sent message: `followupList`.
- Conflicting customer invite, money, or contract mail: `notifyOwner`.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. Mass sends, outside attendees, cancels, and deletes ask first. After a send, store the returned IDs with the task.
