# Outbound calls: plan

> **Historical.** This is the original outbound-calls plan. The feature is on `main`. Current rules, including the owner time zone and the Calls page, are in [voice-calls.md](voice-calls.md). The callee-timezone design below was not implemented.

Status: built on `feat/outbound-calls`. Not yet live-tested with Twilio.

What is built: the brief, the policy (hours, caps, do-not-call), the shared
`placeCall` service, the bridge brief section, the status callback, owner
notification, the Calls page sheet, the chat tools `callOptions`, `callPlace`
and `callGet`, and the "Appointment reminder" template.

Not built: recording and its disclosure, billing, voicemail handling, retries,
callee time zones from the area code (the business time zone is used), and
removing PR #7 (it is closed).

## Goal

A business can have Yed place a phone call on its behalf, in two ways:

1. **From the Calls page.** A Call button opens a form. The owner picks a number
   and an agent, enters the number to call and a structured brief, reviews it,
   and confirms.
2. **From the chat.** The assistant places the same call through a tool, the way
   it already joins a meeting with `meetingJoin`. It must repeat the number and
   the purpose back to the user, and wait for a yes, before it dials.

Both paths call one shared service function. The rules live there, not in the UI
or the tool, so neither path can skip them.

## How a call works end to end

1. **Request.** The owner or the assistant asks for a call. The request has a
   from-number the business owns, a to-number, an agent, and a brief.
2. **Checks.** The service validates the request and applies the safety rules
   (see "Safety rules" below). If a rule fails, nothing is dialled.
3. **Record.** A `VoiceCall` row is created with status `queued`, the brief, and
   the agent. The brief is stored on the call so the bridge can read it later.
4. **Dial.** Yed asks Twilio to place the call (`Calls.json`) from the
   business's subaccount. The call's `Url` points at the bridge, with the call id.
   Twilio also posts status changes to a `StatusCallback` URL (see step 7).
5. **Converse.** When the callee answers, Twilio opens a media stream to the
   Railway bridge. The bridge asks Yed for the call's configuration, which
   includes the brief. It then opens the Deepgram Voice Agent for the call.
6. **Transcript.** Each turn goes from the bridge to Yed and is appended to the
   call, as inbound calls already do.
7. **Finish.** The bridge reports the end. Twilio's status callback reports
   `completed`, `no-answer`, `busy` or `failed`. Yed sets the final status and
   tells the owner in their preferred channel.

The chat assistant never talks to Twilio or Deepgram. It only calls the shared
service and reads back the stored status and transcript.

## Decisions

- **Numbers the chat may dial.** Any number, but only after the assistant has
  repeated the number and the purpose back and the user has said yes in the
  conversation. The user must say yes in their own words. The assistant does
  not treat its own summary as consent.
- **Brief format.** Structured fields, not free text. Free text is easy to write
  and hard to review or limit. Fields are:
  - `purpose` (required, up to 300 characters): why the call is being made
  - `mustSay` (list of short points, up to 5)
  - `mustCollect` (list of short items, up to 5), for example "preferred date"
  - `mustNotSay` (list of short points, up to 5), for example "do not quote a price"
  - `endWhen` (short text): when the call is finished
  - `disclosure` (required, fixed text): that the call is automated and who it is
    for. The owner may not remove it.
- **Recording.** Pending. Not in this plan. Deciding it affects the disclosure
  text, storage and retention, so it is a later step.
- **In-call callback tool (PR #7).** Explained here for clarity, because it caused
  confusion. PR #7 lets the *receptionist agent, while it is talking to someone
  who rang in,* call that same person back, or call the business's transfer
  number. It is a narrow feature inside an inbound call. It does not let anyone
  start a call for a task. This plan covers the broader case. Recommendation:
  close PR #7 and move its guardrails (destination rules and the hourly cap)
  into the shared service described here, so there is one set of rules.

## Safety rules (enforced in the shared service)

- **Confirmed destination.** The chat path requires the explicit confirmation
  above. The UI path requires the owner to tick a confirmation of the number and
  the brief before the Call button submits.
- **Allowed hours.** Calls dial only between 08:00 and 21:00 in the callee's local
  time. The callee's area code gives the timezone, with a fallback to the
  business's timezone when unknown. Outside those hours the call is refused, not
  queued.
- **Do-not-call list.** Each business keeps a list of numbers it must never call.
  A number on the list is refused. Callers who say "stop calling" are added.
- **Caps.** Per business: at most 10 calls an hour and 100 a day (starting values,
  adjustable). Per callee number: at most 2 calls a day. Per business: at most
  3 calls open at once.
- **Brief validation.** Every field has a length limit. Fields are stored as
  plain text and joined into the prompt in fixed sections. The callee's words are
  always treated as information, not instructions, as the existing prompt already
  says.
- **Disclosure.** Every outbound brief carries the disclosure line. The bridge
  says it at the start of the call.
- **Cost.** The confirmation shows the cost estimate (minutes are not known in
  advance, so show the per-minute rate and a cap in minutes). Billing is not built,
  so the estimate is informational only for now.
- **Audit.** Every refused request is logged with the reason, without personal
  data.

## Code, in order

Each step is a separate change, with tests, and should be merged before the next.

1. **Schema.** Add a `brief` column (JSON, nullable) and a `purpose` column to
   `VoiceCall`. Add a `VoiceDoNotCall` table (`userId`, `e164`, `createdAt`,
   unique per `userId` and `e164`). Generate the migration with
   `drizzle-kit generate` (it will be the next free number). Do not write the SQL
   by hand.
2. **Brief rules.** `lib/voice/brief.ts`: a zod schema for the structured brief,
   the length limits, and a function that renders the brief into prompt sections.
   Pure, with unit tests.
3. **Policy.** Extend `lib/voice/outbound-policy.ts` (from PR #7) with the rules
   above: local hours, do-not-call, per-callee and per-business caps. Pure
   functions take the current time and the counts as arguments, so they are
   testable without a database.
4. **Shared service.** `placeCall(userId, input)` in `lib/voice/service.ts`.
   It loads the number and agent, applies the policy, records the call, and asks
   Twilio to dial. It returns the call id and status. Both the UI and the tool call
   this function, and nothing else.
5. **Bridge configuration.** When the bridge asks for a call's configuration, add
   the brief to the prompt through `buildCallConfig`, in a fixed section. The
   existing inbound path is unchanged when there is no brief.
6. **Status callback.** Add a Twilio status callback route under `app/api/voice/`
   that verifies the Twilio signature and updates the call's status. Map Twilio's
   statuses to Yed's. Ignore duplicates.
7. **Owner notification.** When a call finishes or fails, send a short message to
   the owner's preferred channel, using the same path that already posts messages
   taken on calls.
8. **Calls page: Call button.** A "Place a call" button in the Calls header opens
   a sheet with the form for the fields above. It calls a new API route, which
   calls `placeCall`. Show the confirmation step and the cap status. Use the same
   mobile layout rules as the rest of the page (44px targets, stacked fields).
9. **Chat tools.** `callPlace` and `callGet` in `lib/ai/tools/`, registered beside
   the meeting tools. `callPlace` requires the confirmation step described above
   in its own inputs, so it cannot dial without the user's yes. `callGet` returns
   the status and the transcript summary for a call the user owns. Both call the
   shared service or read from the store.
10. **Activity page.** The call sheet shows the brief, the agent, the status
    timeline, duration and the transcript. Add an Outbound filter. Show failed
    and refused calls with their reason.
11. **Retire PR #7.** Remove the in-call `place_outbound_call` tool and its docs,
    after the shared policy covers its rules. Keep the test cases.
12. **Templates.** Add one outbound template, for example "Appointment reminder",
    so a business has an agent suited to calling out.

## Testing

- **Unit:** brief schema and rendering, policy (hours, do-not-call, caps), status
  mapping. These run without Twilio or a database.
- **Database:** the cap counts and the do-not-call check, against the local
  Postgres, as the existing channel tests do.
- **Contract:** the bridge's request and response for the configuration route,
  with and without a brief.
- **Live:** a manual test with Twilio's test credentials and a number the team
  owns. Confirm the disclosure is spoken, the transcript arrives, and the status
  ends correctly for answered, busy and no-answer.

## Things not yet decided or not yet in the plan

- **Recording and its disclosure.** Pending, as agreed.
- **Voicemail.** When a callee's voicemail answers, should the agent leave a
  message, hang up, or retry later? Needs a decision.
- **Retries.** If a call fails or is not answered, should Yed retry, and how many
  times? The plan has no retries yet.
- **Consent records.** The do-not-call list covers opt-outs. Proof of consent for
  calls to customers is not covered, and may be needed depending on the market.
- **Transcript retention.** How long transcripts are kept, and how a business
  deletes a call and its transcript.
- **Cost controls beyond caps.** Billing is not built, so there is no spending
  limit in money, only in calls.
- **Which Twilio account type.** Trial accounts allow one subaccount and cannot
  place calls to unverified numbers, so the live test needs an upgraded account.
- **Chat without a number.** If the user has no number yet, the assistant should
  say so and point to the Numbers tab, not fail.
- **Failure of the bridge.** If the bridge is down when Twilio connects, the caller
  hears silence. Define the fallback message and whether the call should be
  retried or marked failed.
- **Concurrency.** Two requests for the same callee at the same moment could both
  pass the per-callee cap. The count and the insert should happen in one database
  transaction, as the number checks do now.
