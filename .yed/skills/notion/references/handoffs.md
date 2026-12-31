# Notion and yed's own tools

Notion holds the reference and the working documents. yed's native tools hold the actions and the reminders.

## Where each thing belongs

- A reference document, SOP, meeting note or client page: Notion.
- A customer's contact record and deal: the CRM (HubSpot, Pipedrive or Salesforce), not Notion.
- A task with an owner and a due date: `createTask`. If the business runs its tasks in Notion, create the Notion row and also keep the yed task so the owner is reminded.
- A fact about the business (its hours, its policies): `knowledgeSearch` and the knowledge base. Notion can hold the long version; the knowledge base holds the answer the voice agent reads.

## Reminders

Use `timerSet` for a time. Do not depend on a Notion date property to remind anyone.

## Notes from calls and meetings

Meeting summaries produced through yed can be filed to Notion as a page under the meetings parent. Keep the decisions and the commitments at the top. Follow-up tasks go through the follow-up flow.

## Knowledge

When Notion holds a policy the voice agent or the customer emails rely on, propose it to the knowledge base with `knowledgeProposeEntry` so the owner can approve it there. Do not answer customers from an unapproved Notion page.

## Approvals

| Notion action | Rule |
| --- | --- |
| Reads, searches, queries, comments on internal pages | Run freely. |
| Creating and appending pages and rows, updating blocks | Run when the owner asked. Overwriting a page you did not write asks first. |
| `NOTION_REPLACE_PAGE_CONTENT` | Dry-run, then ask. |
| `NOTION_DELETE_BLOCK`, `NOTION_ARCHIVE_NOTION_PAGE`, `NOTION_MOVE_PAGE` on a shared page | Ask. |
| Sharing or changing who can see a page | Ask. |

## Sharing

Before you tell the owner a page is ready for a customer, check that it is the public version and that it holds no internal notes.
