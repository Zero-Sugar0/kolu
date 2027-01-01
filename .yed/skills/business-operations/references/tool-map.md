# Tool map

Which yed tool or connected app to use for each job. Connected apps are reached through Composio: search for the action with `findTools`, then run it. Each app has its own skill in this catalog with its actions. Load that skill before using an app you have not used in this conversation.

Use the business's own system of record for customer and money data. Use yed's tools for tasks, plans, memory, knowledge, follow-ups, calls, meetings and reports.

## yed tools

| Job | Tool or skill |
| --- | --- |
| Hours, prices, policies, FAQ | `knowledgeSearch`, `knowledgeRead`; `knowledgeProposeEntry` to suggest a new entry |
| Who the business is, team, goals | `readMemoryFile`, `searchMemoryFiles`, `writeMemoryFile`, `editMemoryFile`; skill `memory` |
| Save a durable fact | `saveMemory` |
| Tasks | `createTask`, `listTasks`, `updateTask`; skill `tasks-and-plans` |
| Multi-step work | `createPlan`, `updatePlanStep`; skill `tasks-and-plans` |
| Calendar and reminders | `calendarList`, `calendarAdd`; skill `calendar-and-reminders` |
| One-time or repeating checks | `timerSet`, `timerRecurring` |
| Promises and follow-ups from calls and meetings | `followupList`; skill `follow-ups` |
| Outbound calls | `callOptions` (check first), `callPlace` (asks), `callGet` (read result) |
| Meetings | `meetingCalendarList`, `meetingJoin` (asks when the owner has not already asked for that meeting), `meetingAgentList`, `meetingInspectScreen` |
| Conversations in the owner's linked channels | `conversationSearch`, `conversationRead` |
| Tell the owner something | `notifyOwner` (urgent or needs a decision) |
| Reports and dashboards | `businessReport`, `showDashboard`, `showPage` |
| Files | `createSpreadsheet`, `createPdfDocument`, `sendFile` |
| Autopilot for lead goals | `autopilotCreate`; skill `autopilot-leads` |
| Approvals waiting | `approvalList` |
| Lead and company research | `searchGoogleMaps`, `findPeople`, `enrichCompany`, `findWorkEmail`, `verifyEmail` |

## Connected apps by job

| Job | Typical apps (load each app's skill) |
| --- | --- |
| Mail | `gmail`, `outlook`, `microsoft-365` |
| Calendar | `google-calendar`, `outlook` |
| Chat with the team | `slack`, `microsoft-teams`, `google-chat` |
| CRM and contacts | `hubspot`, `pipedrive`, `salesforce`, `zoho`, `activecampaign`, `freshsales`, `close`, `attio` |
| Accounting and invoices | `quickbooks`, `xero`, `freshbooks`, `zoho-books`, `sage-intacct`, `netsuite` |
| Payments | `stripe`, `square`, `paypal`, `ramp` |
| Payroll and HR | `gusto`, `bamboohr`, `personio`, `deel`, `workday` |
| Trade and job management | `jobber`, `housecall-pro`, `servicetitan`, `fleetio`, `companycam`, `procore-core` |
| Projects and tasks | `asana`, `monday`, `clickup`, `basecamp`, `trello`, `jira`, `todoist` |
| Time tracking | `harvest`, `toggl-track`, `clockify` |
| Documents and sheets | `google-drive`, `google-sheets`, `google-docs`, `dropbox`, `onedrive` |
| Signatures | `docusign`, `documenso`, `boldsign` |
| Forms and intake | `typeform`, `jotform`, `googleforms` |
| Booking | `calendly`, `google-calendar` |
| Reviews and reputation | `google-business-profile` |
| Support and tickets | `zendesk`, `freshdesk`, `help-scout`, `intercom` |
| Analytics and ads | `google-analytics`, `google-ads`, `meta-ads`, `tiktok-ads`, `google-search-console` |

Some apps in the list may not exist in this catalog. Search the catalog before assuming an app is connected or supported. If the business uses an app that is not listed, use `findTools` with the job, then ask the owner to connect the app.

## Rules for using apps

- Write-back (creating or changing records in the business's system) follows the approval mode when it sends, pays or deletes. Ordinary record updates run.
- Read first. Confirm the record's current state before changing it.
- Record the app and the record id in the task or plan, so the next person can find it.
- If an app call fails, read the error, retry once if the error is transient, and tell the owner if it still fails. Do not switch to a different system without asking.
