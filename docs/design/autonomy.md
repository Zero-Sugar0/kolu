# Autonomy: departments, the machine, and what still asks

This is how Yed acts today, and the one rule that should stay tight.

## Departments

The main agent hands work to a department with `delegate`. A manager can hand a part to its own specialists. A manager cannot hand work to another department. Forge and Reach are not on the research agents.

| Department | Does | Does not |
| --- | --- | --- |
| Research | Reads tasks, plans, the report, and memory. Can read connected apps. | Forge, Reach, the computer, calls, meetings, writes |
| Lead | Finds people and companies with Forge and Reach | Calls, meetings, the computer |
| Enrichment | Fills in and verifies email, phone, and profile with Forge and Reach | Sends the email, places the call |
| Coding | Terminal, project files, processes, desktop. The machine runs without asking | Forge, Reach, calls, meetings |
| Communication | Places a named call. Joins a meeting and talks live | Invents a number or a meeting link. Promises a price it was not given |

Forge and Reach bill included credits. Reach is 4,300+ endpoints. Forge chooses the provider and falls back. Neither is a subscription the owner buys beside Yed. The cost cap on a catalog call (default $0.50, hard max $5) is the spend guard. The department does not ask before a lookup inside that cap.

Composio stays on the main agent. It searches the app catalog and runs the action. Departments do not each grow a second copy of every app.

## The machine

The computer is the agent's. Coding, and the main agent, may create files, run commands, and drive the desktop without asking. That is not too aggressive. The machine does not spend the owner's money and does not message their customers.

What should still wait:

- A card payment. Already waits for approval.
- Deleting the owner's memory or knowledge. Already waits.
- A call or a meeting with no named person or link. The communication department is instructed not to invent one. Do not weaken that.
- A mission that sends email, books, or commits terms with nobody watching. Today those run unless the owner turns asking on. Payments and deletions always ask. If outbound from a mission feels too open, change `send_outreach` and `book_meeting` in `DEFAULT_MISSION_RULES` from auto to ask, and let the owner switch a mission back to auto once they trust it. Do not put that ask on the computer.

## What is already built

- Composio triggers are verified, stored, and queued to an agent run (`app/api/webhooks/composio/route.ts`).
- The daily check reviews the owner's tasks with a fixed tool list and messages the owner only when something needs them.
- Missions run on their own between chats, with a state machine and an approval queue for the actions that must wait.
- Durable chat is built. `DURABLE_CHAT=1` runs each model call and each tool call as its own step.

## Still open

1. Should mission outreach and meeting-booking stay auto, or start as ask until the owner opts in?
2. Should a refused action skip only that step, or stop the whole mission cycle?
3. How long trigger events are kept, and who can read them.
