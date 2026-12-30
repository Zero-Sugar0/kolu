---
name: calendar-and-reminders
description: Add, move, and remind about calendar events in the owner's time zone. Use when planning a time, a reminder, or a meeting.
tools:
  - calendarList
  - calendarAdd
  - calendarUpdate
  - calendarCancel
  - getTime
---

# Calendar and reminders

Every date is in the owner's time zone. If the time is ambiguous, ask before you write.

## Before you add

1. Call `getTime` if the zone is unclear.
2. Call `calendarList` for that day so you do not double-book.
3. Confirm a vague time such as "Friday afternoon" with the owner.

## Write

- `calendarAdd` for a new event. Set `remindBeforeMinutes` when a reminder matters.
- `calendarUpdate` to move or change an event. Reschedule; do not cancel and recreate.
- Never cancel or delete an event unless the owner asked. `calendarCancel` waits for that ask.

## Meetings and follow-ups

A meeting or call can create a calendar item and a follow-up. Read the existing event before adding another. After the meeting, use the follow-up record rather than inventing a new event.

## Examples

- Owner: "Book the supplier call Tuesday at 10." → list that morning, then add 10:00 in the owner's zone with a reminder.
- Owner: "Move it to 11." → `calendarUpdate` the same event.
- Owner: "Cancel Thursday's visit." → confirm, then `calendarCancel`.
