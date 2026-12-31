# Asana scenarios

Asana runs the team's work when the business has outgrown a notepad. Each case below turns something said in an email, a call or a meeting into a task someone owns.

## 1. A customer asks for something by email

1. `ASANA_SEARCH_TASKS_IN_WORKSPACE` with the customer's name, to see if there is already a task.
2. If there is one, `ASANA_CREATE_TASK_COMMENT` with the new request and the date. Do not create a second task.
3. If there is none, `ASANA_CREATE_A_TASK` in the customer's project, assigned to the person who handles that work, with the due date the customer gave.
4. Add the customer's email as a comment, or attach it with `ASANA_CREATE_ATTACHMENT_FOR_TASK` if it is long.

## 2. Turn a new job into a checklist

1. `ASANA_CREATE_A_PROJECT` for the job, named with the customer and the address.
2. `ASANA_CREATE_SECTION_IN_PROJECT` for Quote, Booked, Doing, Invoiced, Done.
3. For a standard install, `ASANA_DUPLICATE_TASK` from the template task, then `ASANA_CREATE_SUBTASK` for anything specific to this job.
4. Assign each task to the person who will do it. Confirm the names with `ASANA_GET_MULTIPLE_USERS` first.

## 3. The owner asks what is late

1. `ASANA_SEARCH_TASKS_IN_WORKSPACE` for incomplete tasks with a due date in the past.
2. Group by assignee.
3. Report the list with the due date and the project. For anything over a week late, suggest the next step, but do not change the date.

## 4. A subtask is done, the parent is not

1. `ASANA_GET_TASK_SUBTASKS` for the parent.
2. If all subtasks are complete, tell the owner the parent can close. Close it with `ASANA_UPDATE_A_TASK` only after the owner says so.

## 5. Weekly status for a big project

1. `ASANA_GET_A_PROJECT` and `ASANA_GET_PROJECT_STATUS_UPDATES` for the last status.
2. `ASANA_GET_TASKS_FROM_A_PROJECT` for what moved this week (completed, overdue, new).
3. Draft the status in the owner's voice, three sentences: what happened, what is next, what needs a decision.
4. On approval, `ASANA_CREATE_PROJECT_STATUS_UPDATE`.

## 6. A task is blocked by another

1. `ASANA_ADD_TASK_DEPENDENCIES` linking the blocked task to the blocker.
2. Tell the assignee of the blocked task in a comment with `ASANA_CREATE_TASK_COMMENT`, so they know why it is waiting.
