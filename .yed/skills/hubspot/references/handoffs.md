# HubSpot and yed's own tools

HubSpot is the record of who the customers are and what was said. yed's native tools carry the reminders, the approvals and the follow-through.

## Where things go

- Who the customer is, what they bought, what was said: HubSpot.
- A reminder to call back: `timerSet`, with the HubSpot deal link in the message.
- A task the team works from: `createTask`. Mirror it in HubSpot as a task if the owner's team lives there.
- A commitment made to a customer: `followupList` so it is tracked, and a HubSpot task so the sales record shows it.
- A fact the business should keep for everyone (a price rule, a service area): `knowledgeProposeEntry`, not a CRM note.

## Lead scoring and call prep

The lead-triage and call-list flows read HubSpot. Keep the fields those flows need current: stage, amount, close date, last contact, owner. A deal with none of these is invisible to triage.

## Approvals

| HubSpot action | Rule |
| --- | --- |
| Search, read, list, retrieve owners, list engagements | Run freely. |
| Create or update a contact, company, deal, note, task, meeting, association | Run when it follows from something the owner said or from an email the owner is already handling. |
| Bulk create or update (`HUBSPOT_CREATE_CONTACTS`, `HUBSPOT_CREATE_DEALS`) | Show the list first, then run once approved. |
| `HUBSPOT_ARCHIVE_CONTACT`, merges of duplicates | Ask. |
| `HUBSPOT_DELETE_CONTACT_GDPR` | Always ask, and only for a verified erasure request. |

## Owner notices

`notifyOwner` for a deal that moved to a stage the owner set as important, a lost deal over the threshold, a duplicate the agent cannot resolve, and a contact who asked to be removed.

## Email and the CRM

Email sent through Gmail or Outlook is not logged automatically in every setup. After a customer email that matters, log the key facts with `HUBSPOT_CREATE_NOTE` or `HUBSPOT_CREATE_EMAIL`, depending on whether the email was sent by the business.
