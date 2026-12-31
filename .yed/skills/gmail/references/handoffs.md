# Gmail and yed's own tools

Gmail is where customers arrive. The work that follows the email is done with yed's native tools. Use them together.

## Reminders and deadlines

- A reminder for a time: `timerSet` (one time) or `timerRecurring` (repeating). Put the person, the number or the thread link in the message so the owner can act without searching.
- A deadline the business must hit: `createTask` with a due date, linked to the contact or the deal.
- A calendar block for a call or visit: `calendarAdd`. Use the owner's time zone.

## Commitments made in mail

When a reply promises something ("we will send the quote Friday"), the commitment is tracked. Use `followupList` to see what is open, and create a task if the commitment is not already there. A commitment without an owner or a date is not finished.

## Owner notices

`notifyOwner` for anything urgent or anything that needs a decision: money, legal wording, a complaint, a new kind of request, a message the approval mode does not allow you to send. Keep the notice to what the owner must decide, with the thread link.

## Memory and knowledge

- A fact a customer gave that the business should keep (a preference, a site address, a family member's name) is written with `saveMemory` only if it is the business's fact, not a private detail. Customer records belong in the CRM.
- A question the knowledge base could not answer: `knowledgeProposeEntry` so the owner can approve the answer for next time.
- Read the `brand-voice` memory file before any draft a customer will read.

## Approvals

| Gmail action | Rule |
| --- | --- |
| `GMAIL_CREATE_EMAIL_DRAFT`, `GMAIL_CREATE_LABEL`, label and read actions | Run freely. |
| `GMAIL_REPLY_TO_THREAD`, `GMAIL_SEND_EMAIL`, `GMAIL_SEND_DRAFT`, `GMAIL_FORWARD_MESSAGE` | Follow the approval mode. Cold email to people who have not written to the business always asks. |
| `GMAIL_MOVE_TO_TRASH`, `GMAIL_MOVE_THREAD_TO_TRASH` | Run for triage the owner has set up. |
| `GMAIL_DELETE_MESSAGE`, `GMAIL_DELETE_THREAD`, `GMAIL_BATCH_DELETE_MESSAGES`, `GMAIL_DELETE_DRAFT` | Always ask. Permanent. |
| Any email that mentions money, a refund, a legal claim, a contract or a price change | Notify the owner, do not send. |

## Keeping the trail

After a send or a label change, record it in the task or plan: the thread ID and what you did. The next person to open the account should not have to search for it.
