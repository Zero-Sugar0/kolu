# Meetings: Recall.ai setup and sync

This page explains how a meeting bot's status, transcript, chat, and participant events reach the Meetings page, and what must be configured in the Recall.ai dashboard for both to work.

## How data flows

| What | How it arrives | Where we handle it |
|---|---|---|
| Transcript words (live) | Realtime endpoint, event `transcript.data`, set in `recording_config.realtime_endpoints` when the bot is created | `app/api/webhooks/recall/route.ts` → `processRecallEventInline` → `processRecallEvent` |
| Meeting chat | Realtime endpoint, event `participant_events.chat_message` | same inline path; messages are stored on `Meeting.chat` |
| Participant join, leave, update, speech, camera, and screenshare | Realtime endpoint, events `participant_events.join`, `leave`, `update`, `speech_on`, `speech_off`, `webcam_on`, `webcam_off`, `screenshare_on`, `screenshare_off` | same route → QStash worker `app/api/webhooks/recall/worker` → `processRecallEvent` |
| Bot status (joining, in meeting, left, done, failed, recording denied) | Status change webhooks, configured in the Recall dashboard. They cannot be subscribed through `realtime_endpoints`. | same route → QStash worker `app/api/webhooks/recall/worker` → `processRecallEvent` |

Recall's own guidance is to listen for status webhooks rather than poll the bot. We follow that. The Meetings page refreshes every 3 seconds while a meeting is active.

## Dashboard setup (required)

1. In the Recall.ai dashboard, open **Webhooks** and add an endpoint:
   `https://<your-production-domain>/api/webhooks/recall`
2. Subscribe to these bot events:
   - `bot.joining_call`
   - `bot.in_waiting_room`
   - `bot.in_call_not_recording`
   - `bot.in_call_recording`
   - `bot.recording_permission_allowed`
   - `bot.recording_permission_denied`
   - `bot.call_ended`
   - `bot.done`
   - `bot.fatal`
3. Set the webhook signing secrets, then redeploy:
   - Create a **workspace verification secret** on the Recall API keys page and put it in `RECALL_WORKSPACE_VERIFICATION_SECRET`. Realtime webhooks always use this secret and send `webhook-id`, `webhook-timestamp`, and `webhook-signature`.
   - Accounts created **before 15 December 2025** also sign dashboard status webhooks with a per-endpoint Svix secret and `svix-*` headers. Copy that endpoint secret (it starts with `whsec_`) into `RECALL_SVIX_WEBHOOK_SECRET`.
   - Accounts created **on or after 15 December 2025** sign dashboard status webhooks with the workspace verification secret and `webhook-*` headers. `RECALL_SVIX_WEBHOOK_SECRET` can stay empty on those accounts.
   - Incoming requests succeed if **any** configured secret verifies the signature. Set both secrets on a legacy account so status webhooks and realtime webhooks both verify.
4. Set `RECALL_API_KEY`. `RECALL_REGION` defaults to `us-west-2`.
5. Keep `PUBLIC_API_BASE_URL` and `QSTASH_CURRENT_SIGNING_KEY` / `QSTASH_NEXT_SIGNING_KEY` set. The worker needs them. When the worker runs on Railway, also set `QSTASH_WORKER_BASE_URL` to that public HTTPS origin so `/api/webhooks/recall/worker` can match the URL QStash signed.

If step 2 is missing, the Meetings page stays on "Joining" after the bot is in the call. Transcript words still arrive, and in that case the app now marks the meeting "Live" as soon as the first transcript words arrive, so the page does not stay stuck.

## Status mapping

| Recall event | Yed status | Meaning |
|---|---|---|
| `bot.joining_call` | `joining` | Bot is connecting |
| `bot.in_waiting_room` | `waiting_room` | Host must admit the bot |
| `bot.in_call_not_recording` | `in_meeting` | In the call, not yet recording |
| `bot.in_call_recording` | `live` | In the call and recording |
| first `transcript.data` | `live` (if still joining or in meeting) | Transcription is running |
| `bot.recording_permission_denied` | `recording_denied` | Host denied recording; the Meetings page shows the denial and Recall leaves after `recording_permission_denied_timeout` |
| `bot.call_ended` | `call_ended` | The bot left the call; the file is still being processed |
| `bot.done` | `done` | Processing complete |
| `bot.fatal` | `fatal` | Bot failed; see the error on the meeting |

## Automatic leave

When a bot is created, Yed sets Recall's `automatic_leave` protections:

- `waiting_room_timeout`: 1200 seconds
- `noone_joined_timeout`: 1200 seconds
- `everyone_left_timeout`: 120 seconds
- `in_call_not_recording_timeout`: 3600 seconds
- `recording_permission_denied_timeout`: 30 seconds
- `silence_detection`: leave after 3600 seconds of silence, starting 1200 seconds after recording begins
- `bot_detection.using_participant_names`: leave when every remaining participant name matches a known notetaker string
- `bot_detection.using_participant_events`: leave when remaining participants never speak or share a screen

## Live awareness

- Incoming meeting chat is stored on the meeting, shown on the Meetings page, and available to the speaking agent through `read_meeting_chat` and the live context attached to tool results.
- The participant roster tracks who is present, speaking, on camera, or sharing a screen. The Meetings page shows that roster, and the speaking agent can call `meeting_roster`.

## Transcript quality

- Recall sends one word per entry. Words are joined with spaces, and punctuation is attached to the word before it (`lib/meetings/transcript.ts`).
- Transcription uses Deepgram `nova-3` with the language hint `en`. The old `multi` hint mixed in words from other languages in English meetings. `MEETING_TRANSCRIPT_LANGUAGE` is a constant in `lib/meetings/bot-payload.ts`, not an environment variable. Change that constant if a meeting is in another language.
- Meeting tools are served at `/api/meetings/tools/[meetingId]/[name]`. The in-meeting agent can call `knowledgeSearch` before stating a policy, price, or FAQ answer.
- Transcripts saved before this fix still have words run together. They are not rewritten.

## Checking that it works

1. Start a meeting with a Google Meet link.
2. The card should go Joining → Live within a few seconds of the bot entering the call.
3. Speak a sentence. The transcript line should appear with normal spacing.
4. Type a chat message. It should appear on the Chat tab.
5. Join with a second participant. The roster should list who is in the call.
6. Remove the bot from the call. The card should move to Processing, then Completed.
