# Review gaps: contacts, app reads, department time, stop-calling

This page is the developer guide for the review-gap work. Start here, then open the area you are changing.

## Where to start

| Area | Code |
| --- | --- |
| Contact verification | `lib/followups/contacts.ts`, `lib/followups/contact-trust.ts`, `lib/db/schema.ts` |
| App read-only classification | `lib/composio/tool-hints.ts`, `lib/ai/subagents/apps.ts`, `lib/missions/rules.ts`, `lib/policy/classify.ts` |
| Daytona `tar` | `package.json`, `pnpm-workspace.yaml`, `@daytona/sdk` |
| Department checkpoints | `lib/ai/subagents/department-checkpoint.ts`, `lib/workflows/department-steps.ts`, `lib/workflows/chat-turn.ts` |
| Stop-calling | `lib/voice/stop-calling.ts`, `lib/voice/stop-calling-handle.ts`, `lib/voice/bridge.ts` |
| App skill tables | `.yed/skills/stripe/references/actions.md`, `.yed/skills/slack/references/actions.md`, `.yed/skills/outlook/references/actions.md` |

Default model remains `openai/gpt-6-luna`. Approval stays on `User.approvalMode`.

## What was built

### Contacts start unverified

`Contact.verified` now defaults to false. A new contact is marked verified only when the address comes from a trusted source: the call's actual number, a calendar attendee, an existing lead email, an email the participant clearly stated as their own and confirmed, an owner-confirmed name mapping, or owner confirmation. A Recall email and a Jev or fuzzy name match stay unverified suggestions. Existing rows keep the verified flag they already have. Contacts created before this change, while the column defaulted to verified, may need owner confirmation if the address was never checked. Migration `0101` changes the default and does not rewrite old contacts.

Follow-ups, chasers, reply matching, and recaps still send only to verified contacts. An unverified address stays an owner task.

Meeting contact resolution still uses the safer participant-email rules from `main`: only an email the speaker says is their own is saved, a spoken email needs a clear confirmation, and bot lines or third-party addresses are not extracted.

### App actions are classified from metadata

Research and approval classification load Composio tool tags such as `readOnlyHint` and `destructiveHint`, and HTTP method when present. `destructiveHint` maps to a deletion and is never treated as read-only. `readOnlyHint`, or HTTP `GET`/`HEAD`, marks a read. If metadata is loaded but omits `readOnlyHint`, a clear read name still counts unless the method is a write. When metadata cannot be loaded, the same conservative name fallback lets known reads run, and unknown names stay writes. Approval checks load the same cached hints. Hints are cached so research stays fast after the first lookup. Read-only research does not ask for approval. Payments, deletions, calls, meeting joins, and outbound sends still follow `User.approvalMode`.

### Daytona tar

`@daytona/sdk` is upgraded to 2.24.0, which accepts `tar` 8 and converts `tar.create()` into a Node stream when needed. `pnpm.overrides` forces `tar@>=8.0.2`. Computer file sync still goes through the SDK upload path.

### Department work checkpoints

Durable chat still validates `delegate` in `runChatToolStep`, then checkpoints the department on `DepartmentRun`. Each chunk runs at most three model steps, saves the earlier messages plus `responseMessages`, and resumes from that checkpoint. Mutating department tools record their outcome under the run, chunk, tool, and normalized input so a replay does not repeat the external action. `askSpecialist` stays inside one chunk and is bounded by the specialist `maxSteps` cap, which is at most 16.

### Stop-calling

A clear stop-calling request is about contacting the person: stop calling, quit calling, stop phoning, never call me again, or do not contact me. A phrase with another object, such as "Stop calling me names" or "Don't call me names", is not a stop. Jev may confirm an unclear phrase, and it may reject a phrase the detector called a stop. Jev never turns a clear none into a stop.

When the phrase is unclear, Yed does not hang up. It sets `VoiceCall.stopCallingConfirmPending` and the turns response includes `confirmStopCalling: true` and `ask: "Just to check, would you like us to stop calling you?"`. The bridge must have the agent ask that question. Only a yes on the next caller turn hangs up, adds the number to the do-not-call list, marks the matching contact `doNotContact`, marks a lead whose profile stores that exact E.164 phone, and notifies the owner once. `mark_do_not_call` still ends the call after the caller has confirmed. Future calls, follow-ups, chasers, and recap sends skip a contact with `doNotContact`.

The voice bridge is a separate deploy. It should keep posting transcript turns to `/api/voice/bridge/turns`, speak the `ask` line when `confirmStopCalling` is true, and end the media session after Yed hangs up through Twilio. If the bridge already ends the call when the agent calls `end_call`, no extra hangup API is required. The bridge must not ignore a hangup that Twilio reports as completed. If the bridge ignores `ask`, the call prompt still tells the agent to ask that question, and Yed still waits for a yes before hanging up.

## How it works

1. A follow-up resolves contacts from trusted sources and leaves every other new row unverified.
2. A research multi-execute call prefetches hints for the inner slugs and runs only read-only actions.
3. A durable `delegate` starts a `DepartmentRun` and loops chunk steps until the department finishes or hits its step cap.
4. A stop-calling turn ends the live call and blocks later outreach.

## Meeting and voice agents could not use assigned apps

The owner assigned calendar and email to a meeting agent, but the live agent said it could not schedule a meeting or email a policy.

Verified causes:

1. Meeting templates stored `Use connected apps only to look up records this meeting needs.` That sentence is rewritten when the brief is built, and new templates no longer include it.
2. The meeting brief always said that sending an email was an example of something the agent cannot do, even when Gmail was assigned. The brief now tells an agent with apps to search, read the schema, and run the action. A meeting with no agent still has no app tools.
3. Composio session tools are the router meta-tools. `callToolDefinitions` exposes those names. The meeting and voice prompts now tell the think model to search, read the schema, and execute.
4. Edit-page slugs such as `google-calendar` now match connected toolkit slugs such as `googlecalendar`.
5. The tool cache is keyed by meeting and app slugs, so a later slug list is not stuck on an earlier empty set.
6. `guardCalendarWrites` now inspects calendar writes inside `COMPOSIO_MULTI_EXECUTE_TOOL`.
7. A queued approval returns "Waiting for the owner's approval" without an `error` field, so the model does not treat the wait as "I can't".
8. The skill gate does not refuse tools.

Reads still run automatically. Sends and bookings still follow `User.approvalMode`.

## Deploy

1. Apply migrations `0101` and `0102` after `0100`.
2. Redeploy the app. No new environment variables.
3. Redeploy the voice bridge only if it does not already post turns and honor a completed Twilio call. See [voice-calls.md](voice-calls.md).
