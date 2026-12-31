# Google Calendar scenarios

Real cases and how a careful operator handles them.

## 1. Book a visit or a call from an email request

The customer writes: "Can someone come Thursday afternoon to look at the boiler?"

1. `GOOGLECALENDAR_GET_CURRENT_DATE_TIME` for the owner's zone, so "Thursday" is a real date.
2. `GOOGLECALENDAR_FIND_FREE_SLOTS` for the technician's calendar, Thursday 12:00 to 18:00.
3. Propose two slots by email (draft in Gmail). Do not book until the customer chooses, unless the business's rule is to book the first free slot.
4. Once chosen, `GOOGLECALENDAR_CREATE_EVENT` with the customer's email as an attendee, the address in the location, the job reference in the description, and `send_updates` set so the customer gets the invite.
5. Create a reminder with `timerSet` for the morning of the visit, and a task to confirm the parts are in stock.

## 2. The owner asks "what did we promise Acme last month?"

1. `GOOGLECALENDAR_FIND_EVENT` with `query: "Acme"` over the last 60 days.
2. For each meeting, `GOOGLECALENDAR_EVENTS_GET` to read the description and the attendees.
3. Cross-check with the CRM notes (HubSpot skill) and the follow-ups (`followupList`).
4. Answer with the dates and what was agreed, and the source for each.

## 3. Reschedule a block of visits after a delay

A supplier is late and six visits on Friday must move.

1. `GOOGLECALENDAR_EVENTS_LIST` for Friday, `singleEvents: true`.
2. Build the new times with `GOOGLECALENDAR_FIND_FREE_SLOTS` for each technician.
3. Draft one email per customer with the new slot (Gmail skill). Do not send yet.
4. Once approved, update each event with `GOOGLECALENDAR_PATCH_EVENT`, or do it in one `GOOGLECALENDAR_BATCH_EVENTS` call if the owner approved the full list. Use `send_updates: all` so attendees hear about it.
5. Record the change in a plan and tell the owner what moved.

## 4. A meeting the owner must join

Calendar shows a client call at 15:00 with a link. The owner asked for a brief and a join.

1. Read the event (`GOOGLECALENDAR_EVENTS_GET`) for the attendees and the agenda.
2. Build a short brief from the CRM and the last call summary.
3. `meetingJoin` only when the owner has asked for that meeting. Do not auto-join.

## 5. A standing weekly block

The owner wants a weekly Monday 09:00 planning block.

1. `GOOGLECALENDAR_CREATE_EVENT` with a `recurrence` rule (weekly, Monday, 09:00 to 09:30, owner's zone).
2. Confirm the first occurrence with the owner before creating it.
3. If the owner wants a reminder too, `timerRecurring` for the same time.

## 6. Something is in the wrong calendar

An event was created on the wrong calendar.

1. Find it with `GOOGLECALENDAR_FIND_EVENT`.
2. Move it with `GOOGLECALENDAR_EVENTS_MOVE` if it is a default-type event. Otherwise recreate it on the right calendar and delete the old one after the owner confirms.
3. Check attendees were not notified of the wrong calendar before you move it.
