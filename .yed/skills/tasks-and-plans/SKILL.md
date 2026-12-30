---
name: tasks-and-plans
description: Create, resume, and update Workbook tasks and plans. Use when work has an owner, a due date, or more than one step.
tools:
  - createTask
  - updateTask
  - listTasks
  - createPlan
  - getPlan
  - listPlans
  - updatePlanStep
  - replanSteps
---

# Tasks and plans

Use a **task** for one piece of work. Use a **plan** when the goal needs ordered steps.

## Resume first

1. Call `listPlans` and `listTasks` before creating anything.
2. If a plan or task already covers the goal, call `getPlan` and continue it.
3. Do not create a second plan for the same objective.

## Create

- One action, one owner, one due date → `createTask`.
- Several steps → `createPlan` with short step titles.
- Link a task to its plan with `planId` when the task belongs to that plan.
- Set `assignee` to the person who owns the work.
- Give due dates in the owner's time zone. A date with no offset is local time.

## Keep status current

- Starting work → `in_progress`.
- Finished → `done`.
- No longer needed → `skipped` on a plan step, or `cancelled` on a task.
- After each step, update that step. Do not leave finished work pending.

## Examples

- Owner: "Remind me to call the supplier Friday." → `listTasks`, then `createTask` with the Friday due date in the owner's zone.
- Owner: "Open Saturday." → `listPlans`. If none exists, `createPlan` with steps such as confirm staff, post hours, open.
- A step is underway → `updatePlanStep` to `in_progress`. A step that will not happen → `skipped`.
