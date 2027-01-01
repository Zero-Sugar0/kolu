# Workbook

The Workbook at `/workbook` is the owner's view of tasks, plans, calendar, memory, answers, activity, follow-ups, and autopilot.

## Owner edits

Every route is scoped to the signed-in owner.

| Area | Owner actions | Routes |
| --- | --- | --- |
| Tasks | Create, edit, complete, archive | `POST /api/workbook/tasks`, `PATCH`/`DELETE /api/workbook/tasks/[id]` |
| Plans | Create, edit, complete, archive, update a step | `POST /api/workbook/plans`, `PATCH`/`DELETE /api/workbook/plans/[id]`, `PATCH /api/workbook/plans/steps/[id]` |
| Answers | Create, edit, delete | `/api/knowledge`, `PATCH /api/knowledge/[id]` |
| Memory facts | Edit or delete | `PATCH`/`DELETE /api/workbook/memory/[id]` |
| Calendar | Add, edit, cancel | `POST /api/calendar/events`, `PATCH /api/calendar/events/[id]` |
| Autopilot | Pause, resume, stop, edit, delete | `PATCH`/`DELETE /api/autopilot/[id]` |

Task cards show description, assignee, and the linked plan. Archive marks a task cancelled or a plan archived. It does not remove the row.

Each tab loads only its own rows. Lists are paged on the server, and search covers tasks, plans, memory, knowledge, and events. Open tasks and future events stay reachable by paging or search. Failed activity events can be retried from the Activity tab.

A missing autopilot or lead returns 404. The Autopilot tab shows that error.

Knowledge proposals have no mission id. Missions and the dashboard send those items to `/workbook?tab=knowledge`. The mission link is hidden when `missionId` is null.

Past calendar events stay on their day and are labelled Past. They are not listed under Next up.

The Calendar tab lists reminders once per source. Repeated follow-up nudges update that row instead of adding another. The reminders list and a long day list use the shared `ListPager`. Last-sent times use the owner's time zone: `11:00 AM` on the same day, otherwise `Dec 31, 11:00 AM`. Call titles use the contact name when known, otherwise a formatted phone number.

The Memory tab shows memory files from the owner file manager, then business-memory facts. A file opens as rendered Markdown. Edit, Save, Cancel, and Delete stay on that panel. Fact edit and delete stay on this page. See [memory-view-missions-site.md](memory-view-missions-site.md).
