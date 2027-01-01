# Notion and yed

- Reference docs, SOPs, and meeting notes: Notion.
- Customer and deal records: the CRM, not Notion.
- A task with an owner and due date: `createTask`. If the team works in Notion, also keep the yed task.
- Business facts the voice agent reads: knowledge base, not an unapproved Notion page.
- Reminders: `timerSet`. Do not rely on a Notion date.

Sends, payments, refunds, and deletes follow the approval mode and the doctrine in `lib/ai/doctrine.ts`. Overwriting a page you did not write, archiving, moving a shared page, and sharing changes ask first.
