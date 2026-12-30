---
name: follow-ups
description: Read meeting and call follow-ups, commitments, recaps, and chasers. Use after a meeting or call, or when the owner asks what was promised.
tools:
  - followupList
  - approvalRequest
  - listTasks
---

# Follow-ups

After a meeting or call, `followupList` is the record. Do not guess a recap, commitment, or send.

## What the record holds

- A recap for participants.
- Commitments: owner or teammate work becomes a task. Outside work waits for a verified contact.
- Chasers for an outside commitment that is still open.

## Rules

- Sends follow the owner's approval mode. Unverified addresses stay an owner task.
- Stop chasing a contact when they reply.
- Chasers wait for weekday business hours in the owner's time zone.
- Hand the item to the owner when there is no verified email, a chaser is rejected or expired, or two chases have already gone out.
- A pending approval is not a send. Report only what `followupList` shows.

## Examples

- Owner: "What did we promise after yesterday's call?" → `followupList`, then report the commitments and their status.
- An outside promise has no verified email → leave it as an owner task and say why.
- The contact replied → stop the chaser and tell the owner.
