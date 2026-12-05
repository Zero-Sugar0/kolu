# Voice calls

Businesses get a phone number that an AI agent answers, and the agent can
place outbound calls. The Calls page has three tabs: Activity (call history
and transcripts), Numbers (buy, assign, release) and Agents (name, voice,
brain, greeting, rules, transfer number).

## Parts

- **Kolu (this repo):** the Calls page, the `/api/voice/*` routes and the
  `VoiceAccount`, `VoiceAgent`, `VoicePhoneNumber` and `VoiceCall` tables
  (migration `0021_voice_calls`).
- **Voice bridge (separate service, Railway):** holds live calls. It relays
  audio between Twilio and the Deepgram Voice Agent. It ships as its own zip
  and is not part of this repo.

## Setup order

1. Deploy the voice bridge on Railway. Set `PUBLIC_BASE_URL` to its address.
2. In Kolu's environment, set `VOICE_BRIDGE_URL` to that same address, and
   `VOICE_BRIDGE_SECRET` to the same secret the bridge has.
3. Set `VOICE_ENCRYPTION_KEY` (32 random bytes, base64). Changing it later
   makes stored subaccount tokens unreadable.
4. Set `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` for the master account.
5. Deploy Kolu. The migration applies on deploy.
6. Test: buy a number, give it an agent, call it.

## Numbers and pricing

- Each business gets its own Twilio subaccount on first use. Its numbers and
  calls use that subaccount.
- The price shown is Twilio's monthly price for a US local number, plus
  `VOICE_NUMBER_MARKUP_CENTS` (default 25 cents). If Twilio's price cannot be
  read, $1.15 is used.
- Buying a number records the price. Charging the business is not built yet.
- If a number cannot be recorded after it is bought, Kolu releases it.

## Agents

- The voice is a Flux TTS voice (`flux-…-en`, Deepgram v2). Speed 1.05 and
  expressivity 1 are fixed for now. Agents saved with an older Aura voice use
  the default voice.
- The brain is one of the managed models Deepgram runs (default Claude Haiku
  4.5; also GPT-4.1 mini and nano, and Gemini 2.5 Flash). Listening uses Flux
  STT with turn-taking set to end-of-turn 0.75, eager 0.55 and a 1.2 s timeout.
- Transfer and end-of-call are deferred until the turn is confirmed, so a
  caller who keeps talking does not hang up by accident.
- The prompt is built from the business description, the may and must-not
  rules, the caller's number and the current time.
- The agent can take messages (saved on the call and posted to the owner's
  preferred channel), transfer to the owner's number, and end the call.

## Not built yet

- Billing for numbers and call minutes.
- Call recording and the disclosure a caller may need.
- Call summaries. The transcript and messages are stored, not summarised.
- App tools on calls (email, calendar). Calls only take messages and transfer.
- Deleting an agent.
- Live tests against Twilio and Deepgram. The bridge's Twilio signature check
  matches Twilio's documented sample, but no call has been placed yet.

## Limits

- The bridge must run as one instance, because pending calls are held in
  memory.
- A Vercel request takes at most 300 seconds on Hobby. Every voice route is
  short and does not hold a call open.

## Outbound call tool

The agent can place a call on the business's behalf with `place_outbound_call`.
Kolu checks each request in `lib/voice/outbound-policy.ts`:

- The destination must be the number the caller dialled from (on an inbound
  call) or the agent's transfer number. Any other number is refused.
- The number must be in full international form (`+` and country code).
- The business may place at most `OUTBOUND_LIMITS.perHour` calls an hour.
- Each call is stored as an outbound `VoiceCall` on the same agent.

The tool's schema lives in the Railway voice bridge, which must register it
with Deepgram. Add this function to the bridge's agent configuration:

```json
{
  "name": "place_outbound_call",
  "description": "Call the caller back, or the business's own transfer number, after the caller has agreed to it. Only these two numbers are allowed.",
  "parameters": {
    "type": "object",
    "properties": {
      "to": {
        "type": "string",
        "description": "The number to call, in full international form, for example +233201234567."
      },
      "reason": {
        "type": "string",
        "description": "A short reason for the call, for the business's records."
      }
    },
    "required": ["to"]
  }
}
```

The bridge posts each call to `/api/voice/bridge/tool` with `name` set to
`place_outbound_call` and `arguments` as a JSON string, the same way it already
handles `take_message`.

## Consent

Calling a person on the business's behalf is regulated. In the US, automated
calls to a number need the recipient's prior consent. The call-back rule keeps
calls to numbers that just called in, which is the lowest-risk case, but the
business is still responsible for the calls its agents place. Before the tool
is switched on for a business, it should confirm that its customers consent to
calls, and that it keeps records of that consent. Recording a call and
disclosing that it is automated are also not built yet.
