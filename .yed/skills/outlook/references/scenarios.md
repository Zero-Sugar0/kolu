# Outlook scenarios

For businesses whose mail and calendar live in Microsoft 365. The habits are the same as Gmail; the tools differ.

## 1. A client asks to move a meeting

1. `OUTLOOK_GET_EVENT` on the meeting to read the attendees and the agenda.
2. `OUTLOOK_GET_CALENDAR_VIEW` for the owner's calendar on the proposed days.
3. Draft a reply offering two slots with `OUTLOOK_CREATE_DRAFT_REPLY` on the client's message.
4. Once the client picks a slot, `OUTLOOK_UPDATE_CALENDAR_EVENT` with the new start and end. Check the attendee list is still complete.

## 2. Triage a morning of mail

1. `OUTLOOK_COUNT_MESSAGES` for unread.
2. `OUTLOOK_LIST_MESSAGES` for the last 24 hours.
3. Sort: customer questions needing a reply, invoices and payments, internal, newsletters.
4. Draft replies for the first group. Move newsletters with `OUTLOOK_BATCH_MOVE_MESSAGES` into a folder the owner set up.
5. Give the owner the short list: what needs them, what is drafted, what was filed.

## 3. A supplier invoice in the inbox

1. `OUTLOOK_QUERY_EMAILS` for the supplier and "invoice".
2. Read the message with `OUTLOOK_GET_MESSAGE`. Note the amount, the due date and the invoice number.
3. Create a task for the owner with the due date. Do not pay or record it without approval.

## 4. An urgent message to the whole crew

1. Draft a short message with `OUTLOOK_CREATE_DRAFT`, addressed to the crew list.
2. Ask the owner to confirm the send. Mass sends are never automatic.
3. After approval, `OUTLOOK_SEND_DRAFT` and record the returned message and conversation IDs on the task.

## 5. Reschedule a team day

1. `OUTLOOK_GET_CALENDAR_VIEW` for each technician.
2. Propose the new schedule to the owner in one list.
3. After approval, `OUTLOOK_UPDATE_CALENDAR_EVENT` per event, with the time zone set on each.
