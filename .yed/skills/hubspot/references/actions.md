# HubSpot actions

The HubSpot actions for contacts, companies, deals, tasks and notes through Composio. Slugs are from the Composio HubSpot toolkit. The CRM is where the customer's history lives, so most actions here are about keeping that history complete.

## Find records first

| Job | Action | Notes |
| --- | --- | --- |
| Find a person | `HUBSPOT_SEARCH_CONTACTS` | Search by email first, then name. Always search before you create. |
| Find a company | `HUBSPOT_SEARCH_COMPANIES` | Search by domain. Domain is more reliable than name. |
| Find a deal | `HUBSPOT_SEARCH_DEALS` | Search by name or by contact association. |
| Any object with filters | `HUBSPOT_SEARCH_CRM_OBJECTS_BY_CRITERIA` | Use for filters the specific searches cannot do (stage, owner, dates). |
| Read one record | `HUBSPOT_READ_CONTACT`, `HUBSPOT_GET_COMPANY`, `HUBSPOT_GET_DEAL` | Use the ID from the search. |
| Lists | `HUBSPOT_LIST_CONTACTS`, `HUBSPOT_LIST_DEALS` | Page through with the cursor. Search limits are 100 per call. |
| Owners | `HUBSPOT_RETRIEVE_OWNERS` | Read owners before you assign anything. Do not guess an owner. |
| Activity history | `HUBSPOT_LIST_ALL_ENGAGEMENTS`, `HUBSPOT_LIST_CONTACT_TASKS` | Read before you follow up, so you do not repeat what was said. |

## Create and update

| Job | Action | Notes |
| --- | --- | --- |
| New contact | `HUBSPOT_CREATE_CONTACT` | Email is the unique key. If it exists, update it instead. |
| Many contacts | `HUBSPOT_CREATE_CONTACTS` | Use for an import the owner approved. |
| New contact from a sentence | `HUBSPOT_CREATE_CONTACT_FROM_NL` | Needs an OpenAI key on the account. Check the output before trusting it. |
| New company | Search by domain first with `HUBSPOT_SEARCH_COMPANIES`. Only create when nothing matches, and check the toolkit's company-create schema before the first write. | Domain is the key to avoid duplicates. |
| New deal | `HUBSPOT_CREATE_DEAL` | Needs a name, pipeline and stage. Read the pipelines before you pick a stage. |
| Deal from a sentence | `HUBSPOT_CREATE_DEAL_FROM_NL` | Good for quick capture. Confirm the stage and amount afterwards. |
| Change any field | `HUBSPOT_PARTIALLY_UPDATE_CRM_OBJECT_BY_ID` | Partial update of one object. Change only the fields that moved. |
| Link records | `HUBSPOT_CREATE_OBJECT_ASSOCIATION`, `HUBSPOT_CREATE_DEFAULT_ASSOCIATION` | Associate a note or task with the contact and the deal. Without this, the note sits alone. |

## Log activity

| Job | Action | Notes |
| --- | --- | --- |
| Task | `HUBSPOT_CREATE_TASK` | Needs `hs_timestamp` (the due time). `hs_task_type` is CALL, EMAIL or TODO. Associate to the contact. |
| Note | `HUBSPOT_CREATE_NOTE` | Needs `hs_timestamp`. The body holds up to 65,536 characters. Put the call summary here. |
| Meeting | `HUBSPOT_CREATE_MEETING` | Use for a meeting that happened or is booked. |
| Email logged | `HUBSPOT_CREATE_EMAIL` | Logs an email that was already sent. It does not send mail. For a send, use Gmail or Outlook. |
| Legacy engagement | `HUBSPOT_CREATE_ENGAGEMENT` | Legacy. Prefer the note, task or meeting actions. |

## Delete (gated)

`HUBSPOT_ARCHIVE_CONTACT` archives a contact and is recoverable. `HUBSPOT_DELETE_CONTACT_GDPR` is permanent: use it only for a verified privacy erasure request, and ask the owner first. `HUBSPOT_DELETE_DEAL_GDPR` archives the deal rather than deleting it.

## Watch out for

- Scopes must match between the Composio connection and the HubSpot app. A missing scope returns a permission error on a single action, not the whole connection.
- The default HubSpot app is unverified. Expect a consent warning when the owner connects.
- `HUBSPOT_SEARCH_OWNERS` is not in this toolkit. Use `HUBSPOT_RETRIEVE_OWNERS`.
- Tasks and notes without `hs_timestamp` fail. Always set it.
