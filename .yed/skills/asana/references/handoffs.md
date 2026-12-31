# Asana and yed's own tools

Asana holds the team's work. yed's native tools hold the owner's own list, the reminders and the plans that span several tasks.

## Tasks: Asana or yed?

- Work the team does and the owner tracks on the board: Asana.
- The owner's own to-dos and reminders: `createTask` and `listTasks` in yed.
- A multi-step plan with one outcome: `createPlan` in yed, with the Asana project linked in the plan's notes. Update steps with `updatePlanStep` as they finish.

Do not keep the same task in both. Pick the system the person doing the work already uses, and link to it from the other.

## Reminders

- A due date in Asana is not a reminder. For the owner, add `timerSet` the morning before.
- A task overdue by more than two days: `notifyOwner` with the task and the assignee.

## Approvals

| Asana action | Rule |
| --- | --- |
| Reads, searches, status reads | Run freely. |
| Creating tasks, subtasks, sections and comments on the team's projects | Run when the owner or a customer request asked for them. |
| Status updates posted to a project | Show the owner first, then run. |
| Changing assignees, due dates or completion on someone else's task | Ask the owner. |
| `ASANA_DELETE_TASK`, `ASANA_CREATE_ATTACHMENT_FOR_TASK` with a customer's personal document | Ask. |

## Owner notices

`notifyOwner` for a job that has slipped past its customer date, a blocker the owner must clear, and a task that a customer has asked about twice without an answer.

## Customers and Asana

Asana is internal. Do not paste customer-facing reply text into an Asana comment as the only copy. Keep the reply in the mail thread and link to it from the task.
