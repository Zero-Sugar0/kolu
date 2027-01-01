# Voice calls

Businesses get a phone number that an AI agent answers, and the agent can
place outbound calls. The Calls page has three tabs: Activity (call history
and transcripts), Numbers (buy, assign, release) and Agents (name, voice,
brain, greeting, rules, transfer number).

After a completed call with conversation, the shared follow-up pipeline writes the call summary and runs even if the voice bridge ends the call before Twilio's status callback. See [follow-through.md](follow-through.md). Outbound calls and meeting joins follow the owner's approval mode.

Call minutes are billed after the connected duration is claimed. The claim still happens once, and a `BillingCharge` row keyed by the call id lets a later Twilio or bridge retry finish usage and Polar if the first attempt failed. The Polar event uses `external_id` `yed.call_minutes:{callId}`.

## Parts

- **Yed (this repo):** the Calls page, the `/api/voice/*` routes and the
  `VoiceAccount`, `VoiceAgent`, `VoicePhoneNumber` and `VoiceCall` tables
  (migration `0021_voice_calls`).
- **Voice bridge (separate service, Railway):** holds live calls. It relays
  audio between Twilio and the Deepgram Voice Agent. It ships as its own zip
  and is not part of this repo.

## Setup order

1. Deploy the voice bridge on Railway. Set `PUBLIC_BASE_URL` to its address.
2. In Yed's environment, set `VOICE_BRIDGE_URL` to that same address, and
   `VOICE_BRIDGE_SECRET` to the same secret the bridge has.
3. Set `VOICE_ENCRYPTION_KEY` (32 random bytes, base64). Changing it later
   makes stored subaccount tokens unreadable.
4. Set `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` for the master account.
5. Deploy Yed. The migration applies on deploy.
6. Test: buy a number, give it an agent, call it.

## Numbers and pricing

- Each business gets its own Twilio subaccount on first use. Its numbers and
  calls use that subaccount.
- The owner can buy a local or toll-free number in the United States (`US`) or
  Canada (`CA`). Search defaults to `US` when the country is omitted. Area codes
  are any three NANP digits; Twilio decides whether that code exists in the
  chosen country. US and Canadian local and toll-free numbers need no Regulatory
  Bundle. Both countries use `+1` E.164 numbers, so inbound and outbound calling
  stay the same.
- The price shown is Twilio's monthly price for that country and number type,
  plus `VOICE_NUMBER_MARKUP_CENTS` (default 25 cents). If Twilio's price cannot
  be read, $1.15 is used for a local number and $2.15 for a toll-free number.
  The bought number stores `country` as `US` or `CA`.
- Each plan includes one number. Extra numbers are billed monthly at the number price plus `EXTRA_NUMBER_FEE_CENTS` (25) in `lib/voice/number-rules.ts`. See `lib/voice/number-billing.ts` and the Polar meter `yed.extra_number_cents`. The displayed buy price uses `VOICE_NUMBER_MARKUP_CENTS`.
- The monthly job writes one `BillingCharge` row per owner and UTC month before it reports Polar. A QStash retry skips a month that is already reported and reuses the same Polar `external_id` if the first report did not finish.
- If a number cannot be recorded after it is bought, Yed releases it.

## Agents

- The voice is a Flux TTS voice (`flux-…-en`, Deepgram v2). Speed 1.05 and
  expressivity 1 are fixed for now. Agents saved with an older Aura voice use
  the default voice.
- The brain is one of the managed models Deepgram runs (default Claude Haiku
  5.5; also GPT-4.1 mini and nano, and Gemini 2.5 Flash). Listening uses Flux
  STT with turn-taking set to end-of-turn 0.75, eager 0.55 and a 1.2 s timeout.
  `lib/voice/think-provider.ts` omits `think.provider.temperature` for
  `claude-haiku-5-5`, `claude-sonnet-5`, `claude-sonnet-5-5`, and `gpt-5.5`.
  Other brains still send temperature. OpenAI `gpt-6-luna`, `gpt-6.1-terra`,
  `gpt-5.6-luna`, and `gpt-5.6-terra` also send `reasoning_mode: "none"` so
  function tools work. Google function schemas omit `additionalProperties`.
  Calls, talk tests, and meetings share these helpers.
- Transfer and end-of-call are deferred until the turn is confirmed, so a
  caller who keeps talking does not hang up by accident.
- The prompt is built from the business description, the may and must-not
  rules, the caller's number and the current time. The agent searches the
  knowledge base with `knowledgeSearch` before stating a policy, price, hours
  rule, or FAQ answer. A stored policy note is a hint only. The agent replies
  in the caller's language unless they ask for another language.
- The agent can take messages (saved on the call and posted to the owner's
  preferred channel), transfer to the owner's number, and end the call.
- The Agents tab lists saved agents and starting templates. A template fills
  the greeting and the may / must-not rules. The business still adds its own
  details and a transfer number. Template ids stay stable so tests and saved
  drafts keep working. Templates live in `lib/voice/templates.ts`.
- Greetings may include `{{business_name}}` (and the older `[Business name]`
  form). Before a call, a Play preview, a Talk test, or a sample, Yed replaces
  those tokens with the name in Settings → Business. If that name is empty, the
  token is removed so the agent never speaks the placeholder.

## Outbound calls

- Placed from the Calls page ("Place a call") or the chat tool `callPlace`. Both
  call `placeCall` in `lib/voice/service.ts`, which applies every rule.
- The owner confirms the number and the brief. The chat tool needs the user's
  own yes, quoted in `userWords`.
- Calls go out 08:00 to 21:00 in the owner's own time zone, set on the Calls page.
  Until it is set, calls are refused. Caps: 10 an hour,
  100 a day, 2 per callee a day, 3 open at once. A refused attempt is kept as a
  failed call with its reason.
- Each outbound call opens with a fixed disclosure that says it is automated.
- Twilio's status callback (`/api/voice/status`) ends the call. The owner gets
  one message per ended call.
- When `VOICE_QUEUE=1`, a caller who finds no free slot waits in a Twilio queue.
  Twilio posts to `/api/voice/hold` for the wait TwiML. That route checks the
  subaccount `X-Twilio-Signature` the same way `/api/voice/status` does, and it
  is on the proxy webhook allowlist. The bundled track is `GET /hold-music.wav`,
  which is served with no session. `HOLD_MUSIC_URL` can replace the bundled
  track with another https URL.
- Do-not-call numbers: `/api/voice/do-not-call`. When a live transcript turn
  from the caller is a clear request to stop calling, or the agent calls
  `mark_do_not_call` after the caller confirms, Yed adds the number to the
  do-not-call list, marks the contact do-not-contact, hangs up through the
  Twilio API, stops future calls, chasers, and outreach, and notifies the
  owner. Without Jev, only an exact allowlisted utterance such as "stop
  calling me" or "never call me again" can hang up on its own. Any other
  phrase, including "Stop calling me now", asks first. The turns response
  then includes `confirmStopCalling: true` and
  `ask: "Just to check, would you like us to stop calling you?"`. Yed hangs
  up only after that allowlisted utterance, a Jev-confirmed request, or a
  short yes after the assistant asks that question. If Jev is off, fails, or
  times out, a non-allowlisted phrase stays a question.
  `mark_do_not_call` follows the same rule and otherwise returns the
  confirmation question. The bridge is not in
  this repo. It must keep posting turns to `/api/voice/bridge/turns`, and when
  the response has `confirmStopCalling: true` it must put the `ask` line into
  the live agent context before the next reply. It must also treat a Twilio
  `completed` hangup as the end of the media session.

## Billing and usage

- Call minutes are recorded (`lib/voice/charge.ts`) and minutes past the plan allowance are sent to Polar as `yed.call_minutes`.
- Extra numbers are billed as described above.
- The older "billing is not built" notes in [outbound-calls-plan.md](outbound-calls-plan.md) are historical.

## Not built yet

- Call recording and the disclosure a caller may need.
- Call summaries. The transcript and messages are stored, not summarised.
- App tools on calls (email, calendar). Calls only take messages and transfer.
- Deleting an agent.
- Live tests against Twilio and Deepgram. The bridge's Twilio signature check
  matches Twilio's documented sample, but no call has been placed yet.

## Retries and voicemail

Outbound retries are off until the owner turns them on. When they are on, an unanswered, busy, or failed outbound call is retried with the original brief, including `mustSay` and `mustCollect`. Each retry stores `VoiceCall.retryCount` and `retryOfId`. The per-callee daily cap schedules the next try for the next day instead of dropping it. After the retry limit, Yed creates an owner callback task with the brief and history.

Outbound calls request Twilio answering-machine detection with `MachineDetection=DetectMessageEnd`, `AsyncAmd=true`, and `AsyncAmdStatusCallback` at `/api/voice/amd`. A machine answer is marked voicemail and is not treated as a conversation. The owner can hang up and draft a written follow-up, or leave a short scripted message.

## Limits

- Pending calls are held in Yed's database, not in the bridge. A bridge
  instance claims a call once, when its media stream opens, so the bridge can run
  on more than one instance. Each live call stays on the instance that took it.
- A Vercel request takes at most 300 seconds on Hobby. Every voice route is
  short and does not hold a call open.
