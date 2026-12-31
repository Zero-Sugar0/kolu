# Google Calendar examples

Find each Calendar action with the composio-apps discovery workflow. This is the owner's Google Calendar, not yed's `calendarAdd` calendar. Use Google Calendar when the owner lives there or attendees need an invite.

## Owner asks: a customer wants a Thursday afternoon boiler visit

1. Resolve "Thursday" in the owner's time zone.
2. Search free slots on the technician's calendar for Thursday afternoon.
3. Propose two slots by email draft. Do not book until the customer chooses, unless the business books the first free slot.
4. After the customer picks, create the event with the address, job reference, and invite. Attendee invites follow the approval mode.
5. Set `timerSet` for the morning of the visit.

## Owner asks: what did we promise Acme last month?

1. Search calendar events for Acme over the last 60 days.
2. Read each matching event's description and attendees.
3. Cross-check CRM notes and `followupList`.
4. Answer with dates, what was agreed, and the source.

## Owner asks: move Friday's six visits because a supplier is late

1. List Friday's events.
2. Find new free slots for each technician.
3. Draft one email per customer. Do not send yet.
4. After approval, update each event and notify attendees.
5. Record what moved.

## Owner asks: join the 15:00 client call

Read the event, build a short brief, then `meetingJoin` only when the owner asked for that meeting.

## Gotchas

- Always pass the time zone. Times without one land in the wrong hour.
- Changing attendees replaces the whole list. Read the event first and send the full list.
- Recurring edits can wipe exceptions or the whole series. Confirm single instance versus all future.
- A duplicate-calendar action makes a calendar, not a copy of its events.
