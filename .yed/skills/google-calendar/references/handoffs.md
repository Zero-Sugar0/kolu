# Google Calendar and yed

- Owner reminders: `timerSet` or `timerRecurring`. Invites do not replace reminders.
- Prep and follow-up: `createTask` and `followupList`.
- yed's own calendar is `calendarAdd`. Use Google Calendar when the owner or attendees live there.
- Meeting join is `meetingJoin`, and it follows the approval mode.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. Invites to people outside the business, deletes, and clearing a calendar ask first. Check the calendar before confirming a visit slot on a call.
