# Meetings: Recall.ai setup and sync

This page explains how a meeting bot's status and transcript reach the Meetings page, and what must be configured in the Recall.ai dashboard for both to work.

## How data flows

| What | How it arrives | Where we handle it |
|---|---|---|
| Transcript words (live) | Realtime endpoint, event `transcript.data`, set in `recording_config.realtime_endpoints` when the bot is created | `app/api/webhooks/recall/route.ts` → `processRecallTranscriptInline` → `processRecallEvent` |
| Bot status (joining, in meeting, left, done, failed) | Status change webhooks, configured in the Recall dashboard. They cannot be subscribed through `realtime_endpoints`. | same route → QStash worker `app/api/webhooks/recall/worker` → `processRecallEvent` |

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
3. Copy the endpoint's signing secret (it starts with `whsec_`) into `RECALL_SVIX_WEBHOOK_SECRET` in the deployment environment, then redeploy. If that variable is empty, the route falls back to `RECALL_WORKSPACE_VERIFICATION_SECRET`.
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
| `bot.call_ended` | `call_ended` | The bot left the call; the file is still being processed |
| `bot.done` | `done` | Processing complete |
| `bot.fatal` | `fatal` | Bot failed; see the error on the meeting |

## Transcript quality

- Recall sends one word per entry. Words are joined with spaces, and punctuation is attached to the word before it (`lib/meetings/transcript.ts`).
- Transcription uses Deepgram `nova-3` with the language hint `en`. The old `multi` hint mixed in words from other languages in English meetings. `MEETING_TRANSCRIPT_LANGUAGE` is a constant in `lib/meetings/recall.ts`, not an environment variable. Change that constant if a meeting is in another language.
- Meeting tools are served at `/api/meetings/tools/[meetingId]/[name]`. The in-meeting agent can call `knowledgeSearch` before stating a policy, price, or FAQ answer.
- Transcripts saved before this fix still have words run together. They are not rewritten.

## Checking that it works

1. Start a meeting with a Google Meet link.
2. The card should go Joining → Live within a few seconds of the bot entering the call.
3. Speak a sentence. The transcript line should appear with normal spacing.
4. Remove the bot from the call. The card should move to Processing, then Completed.
