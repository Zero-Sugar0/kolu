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
| Sales, marketing, support | Additional department fleets in `lib/ai/subagents/departments.ts` | Tools outside that department's pool |

Forge and Reach bill included credits at twice the catalog charge. Reach is 4,300+ endpoints. Forge chooses the provider and falls back. Neither is a subscription the owner buys beside Yed. The cost cap on a catalog call (default $0.50 owner price, hard max $5) is the spend guard. The department does not ask before a lookup inside that cap.

Composio stays on the main agent. It searches the app catalog and runs the action. Departments do not each grow a second copy of every app.

## The machine

The computer is the agent's. Coding, and the main agent, may create files, run commands, and drive the desktop without asking. That is not too aggressive. The machine does not spend the owner's money and does not message their customers.

What should still wait:

- A card payment. Already waits for approval unless the owner's approval mode is `auto` and the injection guard is clear. See [decisions.md](../decisions.md).
- Deleting the owner's memory or knowledge. Already waits.
- A call or a meeting with no named person or link. The communication department is instructed not to invent one. Do not weaken that.
- A mission that sends email, books, or commits terms with nobody watching. When decisions are on, those follow the owner's approval mode. When decisions are off, they wait until the mission turns auto-approve on. In `approve_for_me`, payments and deletions still ask. Do not put that ask on the computer.

## What is already built

- Composio triggers are verified, stored, and queued to an agent run (`app/api/webhooks/composio/route.ts`).
- The daily check reviews the owner's tasks with a fixed tool list and messages the owner only when something needs them.
- Missions run on their own between chats, with a state machine and an approval queue for the actions that must wait.
- Durable chat is the production default. Each model call and each tool call is its own step. Set `DURABLE_CHAT=0` to opt out.
- System 1 decisions can pre-load a skill, triage events, and apply the owner's approval mode (`always_ask`, `approve_for_me`, `auto`). See [decisions.md](../decisions.md). Payments and deletions still wait in `approve_for_me`. `auto` keeps the injection guard and does not apply that critical blocklist.

## Still open

1. Mission outreach and meeting-booking start as ask until the owner opts in.
2. Should a refused action skip only that step, or stop the whole mission cycle?
3. How long trigger events are kept, and who can read them.
