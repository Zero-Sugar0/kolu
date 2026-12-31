# Outlook and yed's own tools

Outlook holds the mail and the calendar. yed's native tools hold the reminders, the tasks and the owner's notices.

## Reminders and tasks

- A reminder for a time: `timerSet`.
- A calendar block the owner wants: `calendarAdd` for the yed calendar, or `OUTLOOK_CREATE_ME_EVENT` for the Outlook one. If the owner uses Outlook, put it in Outlook.
- A follow-up on a sent message: `followupList`, plus a task if it has an owner.

## Approvals

| Outlook action | Rule |
| --- | --- |
| Reads, searches, counts, calendar views | Run freely. |
| Drafts, folder creation, moving or flagging messages | Run for the owner's own triage. |
| `OUTLOOK_SEND_EMAIL`, `OUTLOOK_SEND_DRAFT`, `OUTLOOK_FORWARD_MESSAGE` | Follow the approval mode. Mass sends and anything to a new address ask. |
| `OUTLOOK_CALENDAR_CREATE_EVENT` and `OUTLOOK_CREATE_ME_EVENT` for the owner | Run when the owner asked. |
| Events with outside attendees, `OUTLOOK_CANCEL_EVENT`, `OUTLOOK_UPDATE_CALENDAR_EVENT` that changes attendees | Ask. |
| `OUTLOOK_DELETE_EVENT` | Ask. |

## Owner notices

`notifyOwner` for an invitation from a customer that conflicts with another booking, a mail that mentions money or a contract, and any send that failed.

## Record keeping

After a send, store the returned IDs with the task. Outlook's send action does not return the message details, so the IDs from the draft send are the only trail.
