# Gmail scenarios

Real cases and how a sharp operator handles them. Use them as patterns, not scripts. Each case ends with the next action, not a summary.

## 1. A customer asks a question by email

The email: "Do you still do the 2pm Saturday slot, and can I bring my dog?"

1. Read the full thread with `GMAIL_FETCH_MESSAGE_BY_THREAD_ID`. Check whether the customer has written before, and whether the business already promised something.
2. Check the answer in the knowledge base (`knowledgeSearch`). Hours, pet policy and availability come from there, not from memory.
3. If the answer is in the knowledge base, draft a reply with `GMAIL_CREATE_EMAIL_DRAFT` inside the thread (`thread_id`). Match the sender's tone. Answer every question. Keep it short.
4. If the approval mode allows a send for this kind of message, send it with `GMAIL_REPLY_TO_THREAD`. If not, leave the draft and tell the owner: "Reply drafted for Saturday 2pm and dog policy. Send?"
5. If the answer is not in the knowledge base, do not guess. Ask the owner in one line, add a `knowledgeProposeEntry` suggestion, and keep the thread open with a "Waiting on owner" label.
6. Label the thread (`GMAIL_MODIFY_THREAD_LABELS`) as "Replied" or "Waiting on owner".

## 2. "Remind me on Monday to call them back"

The owner, or a customer's email that says "remind me", asks for a reminder. Do not create a Gmail draft for a reminder. Create the reminder.

1. Work out the date and time from the owner's time zone (memory `profile`). "Monday" means the next Monday, at a sensible business hour unless a time was given.
2. Call `timerSet` with the time and a message that names the person, the number and the thread link. The reminder fires at that time and the owner gets it.
3. Also create a task with `createTask` for the callback, due that Monday, linked to the contact.
4. Tell the owner what you set: "Reminder set for Monday 9:00 to call Jane about the quote."

## 3. A payment or money dispute arrives by email

The email: "We were charged twice for March, please refund one." or "We will not pay the second invoice until you fix the price."

Money is never negotiated by drafting. Do this:

1. Read the thread. Do not reply to it.
2. Check the ledger for the invoice and the payments (QuickBooks or Stripe skill, read only).
3. `notifyOwner` now, with the amounts, the invoice numbers and the customer's exact ask.
4. Label the thread "Owner decides". Create a task for the owner.
5. If the owner approves a refund or a reply, draft the reply and the refund action. Refunds always ask first.

## 4. Chasing mail nobody answered

A sweep runs on the sent folder, not the inbox.

1. `GMAIL_FETCH_EMAILS` with `in:sent older_than:3d newer_than:14d -label:replied`. Read the subject and the last sent message.
2. For each thread, check whether a reply came in on another thread or in Slack. Use `GMAIL_FETCH_MESSAGE_BY_THREAD_ID` to confirm.
3. If nothing came back, draft a short nudge in the same thread (`GMAIL_CREATE_EMAIL_DRAFT` with `thread_id`). One nudge per thread, then a task.
4. Summarise for the owner: the threads, the drafts, and what is still open.

## 5. An invoice or a document arrives as an attachment

1. Find the message with `GMAIL_FETCH_EMAILS` (`has:attachment filename:pdf`).
2. Download with `GMAIL_GET_ATTACHMENT`.
3. Read the amounts, the vendor and the due date. Do not key anything into the accounting app until the owner approves the bill.
4. Create a task for the owner with the due date. If it is a bill to pay, hand it to the bill-payment process in the accounting skill.

## 6. A new lead writes in

1. Read the message and the sender's signature. Look up the company with `enrichCompany` or `findPeople` if it is a business enquiry.
2. Search the CRM for the contact (HubSpot `HUBSPOT_SEARCH_CONTACTS` or the business's CRM). If there is no record, create one.
3. Create a deal and a task for the owner or the sales person. Reply with a drafted, personal answer, or a meeting link if the owner set one up.
4. Label the thread "Lead". Keep the lead's history in the thread, not in a separate note.

## 7. Out-of-office and bounced mail

Read the bounce or the out-of-office reply. Do not resend automatically. Update the contact's status in the CRM, then create a task to try again at the date the person gave, using `timerSet`.

## 8. A customer is angry

1. Do not reply in the first minute. Read the whole thread.
2. Notify the owner with the core complaint, the customer's history, and the single most useful fact.
3. Draft a reply that acknowledges the specific problem and proposes one concrete next step. Keep it human. No apology templates.
4. Hold the send until the owner has seen it, unless the approval mode says the message is safe to send.
