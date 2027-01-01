# Yed documentation

This index is the map of developer and operator docs. Start with the [root README](../README.md) for setup, then open the guide for the area you are changing.

When a feature changes, update the matching page in the same pull request. See [CONTRIBUTING.md](../CONTRIBUTING.md).

## Start here

| Doc | What it covers |
| --- | --- |
| [README](../README.md) | Overview, setup, architecture, repo map, env, tests, deploy |
| [Architecture](architecture.md) | Runtimes, request gates, major subsystems |
| [Agent execution](agent-execution.md) | Durable chat, step budgets, stall handling, unattended loops |
| [Decisions](decisions.md) | Jev, skill routing, event triage, safety, approval modes |
| [Models](models.md) | Gateway catalogue, tiers, guests, unattended default |
| [Tools and Composio](tools-and-composio.md) | Tool pool, connected apps, Forge, Reach, browser |
| [Files and Composio attachments](composio-files.md) | File handles, staging before Composio execution, and attachment limits |
| [Telegram formatting](telegram-formatting.md) | Markdown to Telegram HTML for every outbound send |
| [Skills](skills.md) | `.yed/skills` source, catalog build, runtime tools |
| [Missions](missions-phase-0.md) | How missions run (filename is historical) |
| [Mission reliability](missions-reliability.md) | Where to start after the mission audit, what was fixed, and how it works |
| [Mission QA suite](reach/mission-audit/README.md) | Manual mission tests; outside runtime skills |
| [Developer handoff](developer-handoff.md) | Current project state, where to start, and the pull request workflow |
| [Design system](design-system.md) | Tokens, accent recipe, page widths, motion, skeletons, and breakpoints |
| [Review gaps](review-gaps.md) | Unverified contacts, app read classification, Daytona tar, department checkpoints, stop-calling, and app skill tables |
| [Changes on 29–30 December 2026](changes-2026-12-29-30.md) | Hosting, memory, Workbook, agent safety, and the open items from that batch |
| [Events](events.md) | Composio triggers, queue, durable event turns |
| [Memory](memory.md) | Memory files, business memory, knowledge base |
| [Memory view, missions, State of Yed, site](memory-view-missions-site.md) | Rendered memory files, stale mission reads, terminal completion, the State of Yed block, and public use cases |
| [Workbook](workbook.md) | Owner tasks, plans, calendar, answers, and autopilot |
| [Background work](background-work.md) | Recipes, timers, daily check, autopilot |
| [Check-in app sweeps](check-in-app-sweeps.md) | Connected-app sweeps inside the hourly check-in |
| [Documents](documents.md) | PDF, Word and spreadsheet creation |
| [Database](database.md) | Schema, migrations, Drizzle commands |
| [Auth and workspaces](auth-and-workspaces.md) | Sessions, teams, owner admin |
| [Security](security.md) | Headers, rate limits, webhook verification, secrets |
| [Bot protection](bot-protection.md) | Lazy guests, BotID, rate limits, stale-guest cleanup |
| [Deployment](deployment.md) | Build, env groups, one-time QStash schedules |

## Operator runbooks

| Doc | What it covers |
| --- | --- |
| [Channels: Slack and Telegram](channel-integrations.md) | Webhooks, linking, Redis |
| [WhatsApp](whatsapp.md) | Meta Cloud API setup |
| [iMessage](imessage-photon.md) | Photon Beta setup |
| [Voice calls](voice-calls.md) | Twilio, Railway bridge, outbound rules |
| [Meetings](meetings-recall-setup.md) | Recall.ai webhooks, transcripts, Calendar V2, screenshare, and post-meeting media |
| [Follow-through](follow-through.md) | Follow-ups after meetings and calls: queueing, commitments, digest, and recovery |
| [Business operations blueprint](business-blueprint.md) | How to run a business on yed with the tools, recipes, and approval modes that exist today |
| [Chat credits](billing/chat-credits.md) | Plan pools and model tiers |
| [Polar billing](payment/polar.md) | Checkout, webhooks, meters |
| [Autonomy](design/autonomy.md) | Department boundaries and what still asks |
| [Legal pages](legal-pages.md) | Launch checklist for Terms and Privacy |

## Historical material

These files are kept for context. They are not the current source of truth.

| Doc | Why it is historical |
| --- | --- |
| [Agent operating plan](agent-operating-plan.md) | Planning document written before missions and the approval queue shipped |
| [Outbound calls plan](outbound-calls-plan.md) | Implementation plan; current rules are in [voice-calls.md](voice-calls.md) |

## Nested package notes

| Doc | What it covers |
| --- | --- |
| [chuskybrowser tools](../lib/ai/tools/chuskybrowser/README.md) | Browser tool package, with a Yed wiring note at the top |

Runtime agent skills under `.yed/skills/` are operator playbooks for the model, not developer guides. Change them only when the agent's procedure should change, then rebuild with `pnpm exec tsx scripts/build-skills.ts`.
