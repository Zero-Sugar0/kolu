# Google Calendar and yed's own tools

Calendar holds the time. yed's native tools hold the follow-through.

## Reminders

- Before a meeting: `timerSet` for an hour before, with the brief in the message.
- Recurring: `timerRecurring`.
- Calendar invites do not replace reminders. A reminder is for the owner, the invite is for the attendees.

## Tasks

- Prep, follow-up and confirmation work for an event: `createTask`, due before the event, linked to the contact.
- A commitment made in the meeting: `followupList` tracks it. Create a task if the follow-up is not already there.

## Notes and summaries

- Meetings joined through yed produce a summary. File decisions and commitments with the follow-up flow, not in the calendar description.
- Keep the calendar description short: the purpose, the job reference, the link. The rest goes in the CRM.

## Approvals

| Calendar action | Rule |
| --- | --- |
| `GOOGLECALENDAR_EVENTS_LIST`, `FIND_EVENT`, `EVENTS_GET`, `FIND_FREE_SLOTS`, `FREE_BUSY_QUERY`, `GET_CURRENT_DATE_TIME` | Run freely. |
| `GOOGLECALENDAR_CREATE_EVENT` for the owner's own time | Run when the owner asked. |
| `GOOGLECALENDAR_CREATE_EVENT` or `PATCH_EVENT` with attendees outside the business | Follow the approval mode. Invites to customers ask unless the owner approved the slot. |
| `GOOGLECALENDAR_DELETE_EVENT`, `CLEAR_CALENDAR`, `CALENDARS_DELETE`, `ACL_DELETE` | Always ask. |
| `GOOGLECALENDAR_BATCH_EVENTS` | Ask once with the full list of changes. |

## Calendar and calls

When a call is placed to a customer to confirm a visit, check the calendar first. Do not confirm a slot that is already taken.
