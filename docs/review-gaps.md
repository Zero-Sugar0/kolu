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

The classifier never marks from a regex match alone, except for a tiny allowlist of whole utterances: "stop calling me", "don't call me again", "never call me again", "take me off your list", "put me on your do not call list", and "remove me from your list". Matching ignores case, punctuation, and apostrophes, and nothing else may be in the utterance. Any other stop or confirm candidate is a question unless Jev confirms it. If Jev is off, fails, or times out, that candidate stays confirm, so the caller is asked and only a yes marks the number. Cues such as unsubscribe, opt out, take me off, remove me, delete my number, erase my number, and delete or remove me from your database, list, or records are at least confirm. Bare "delete" or "erase" is not a cue: "Delete the contact from your database" and "Erase the recording of this call" stay none. Quoted spans stay one unit and are confirm. "Can you call me tomorrow?" and "My number is 555" are none. A Jev rejection is stored on `VoiceCall.stopCallingJevRejected`, so a later failed Jev call cannot allow the mark. Jev never turns a clear none into a stop. The phrase table lives in `lib/voice/stop-calling.fixture.ts`.

When the phrase is unclear, Yed does not hang up. It sets `VoiceCall.stopCallingState` to `asked` and stores the turn index, and the turns response includes `confirmStopCalling: true` and `ask: "Just to check, would you like us to stop calling you?"`. Only a short yes after the assistant has asked that question sets `confirmed`. A yes in the same batch as the unclear phrase, before the assistant asks, leaves the state at `asked`. A yes includes sure and absolutely. "Yes, 3pm works" is not a confirmation. A no sets `declined`. Once the state is `confirmed`, later turns in the same batch do not downgrade it. `mark_do_not_call` works only when the state is `confirmed`, or when the latest caller turn is an allowlisted stop, or a Jev-confirmed stop that Jev did not reject. The call prompt includes the stop-calling rule even when the call has no tools, and it adds the pending note while the state is `asked`. Future calls, follow-ups, chasers, and recap sends skip a contact with `doNotContact`.

The voice bridge is a separate Railway deploy and is not in this repo. It must keep posting transcript turns to `/api/voice/bridge/turns`. When that response has `confirmStopCalling: true`, the bridge must add the returned `ask` line, or the pending prompt note, to the live agent context before the next reply. The bridge must also treat a Twilio `completed` hangup as the end of the media session. Yed itself hangs up through Twilio after a confirmed stop, so the bridge does not need a new hangup API.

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
3. Update the separately deployed voice bridge so a turns response with `confirmStopCalling: true` makes the agent ask the returned question before the next reply. The bridge must still post turns and honor a completed Twilio hangup. See [voice-calls.md](voice-calls.md).
