# HubSpot scenarios

How a sharp operator keeps the CRM honest without making the owner do data entry.

## 1. A new enquiry arrives by email

1. `HUBSPOT_SEARCH_CONTACTS` by the sender's email. If found, read the record and its history with `HUBSPOT_LIST_ALL_ENGAGEMENTS` before replying.
2. If not found, search the company by domain with `HUBSPOT_SEARCH_COMPANIES`. Create the company if it is missing.
3. `HUBSPOT_CREATE_CONTACT` with the email, name and company, then associate the contact to the company.
4. `HUBSPOT_CREATE_DEAL` in the new-lead stage, associated to the contact.
5. `HUBSPOT_CREATE_NOTE` with the email's key facts, so the context is on the record.

## 2. The owner had a call

The owner says: "Just got off with Dana, she wants the install in May, budget is around 4k."

1. Find Dana's contact and deal.
2. `HUBSPOT_CREATE_NOTE` with the summary. Associate it to the contact and the deal.
3. `HUBSPOT_PARTIALLY_UPDATE_CRM_OBJECT_BY_ID` on the deal for the amount and close date.
4. `HUBSPOT_CREATE_TASK` for the proposal, due the next business day, type TODO.
5. Tell the owner what changed in one short list.

## 3. Find everyone who has gone quiet

1. `HUBSPOT_SEARCH_DEALS` with open stage and a last-activity date older than 21 days, using `HUBSPOT_SEARCH_CRM_OBJECTS_BY_CRITERIA` for the filter.
2. For each deal, read the last engagement with `HUBSPOT_LIST_ALL_ENGAGEMENTS`.
3. Group into: needs a nudge, needs a call, needs to be closed as lost. Propose the grouping to the owner.
4. Once approved, create the tasks (`HUBSPOT_CREATE_TASK`) for each, not the nudges themselves. Nudges are drafted in Gmail.

## 4. Two records for the same person

1. Search by email and by name. Read both records.
2. Do not merge automatically. Show the owner the two records side by side, with the fields that differ.
3. After approval, update the surviving record and archive the duplicate (`HUBSPOT_ARCHIVE_CONTACT`), with a note saying why.

## 5. A customer asks to be removed

1. `HUBSPOT_SEARCH_CONTACTS` to find every record for that email.
2. For a normal opt-out, update the marketing status on the record rather than deleting it. The record is needed to honour the opt-out.
3. For a formal erasure request, notify the owner. Do not run the GDPR delete action until the owner has verified the request.

## 6. Morning pipeline list

1. `HUBSPOT_LIST_DEALS` filtered to open deals with a close date in the next seven days.
2. `HUBSPOT_LIST_CONTACT_TASKS` for overdue tasks.
3. Give the owner the list in three groups: closing this week, overdue tasks, stalled deals.
