# Meetings: Recall.ai setup and sync

This page explains how a meeting bot's status, transcript, chat, and participant events reach the Meetings page, and what must be configured in the Recall.ai dashboard for both to work.

Participant emails require Recall's participant-email feature flag. Ask Recall support (`support@recall.ai`) to enable it. Emails appear only for bots scheduled through Calendar V1/V2, including a bot sent to a matching calendar event when the owner pastes a meeting link. Ad-hoc Create Bot bots never receive emails. The `email` field is usually absent on `participant_events.join` and appears on `participant_events.update` after Recall matches the invite. Meeting joins and outbound sends from a meeting follow the owner's approval mode. When a recap or follow-up is likely, Yed asks once, at a natural pause, where each participant wants the materials sent. A spoken address is read back and saved only after the participant confirms it. A written address in the meeting chat is saved only when the message shows it is the speaker's own address. A declined request stays on that meeting and is left for the owner to confirm later. If a matching calendar event already has a bot, the pasted-link join reuses that meeting and bot.

## How data flows

| What | How it arrives | Where we handle it |
|---|---|---|
| Transcript words (live) | Realtime endpoint, event `transcript.data`, set in `recording_config.realtime_endpoints` when the bot is created | `app/api/webhooks/recall/route.ts` stores the line on `Meeting.transcript` before it returns 2xx. If that write fails, the event is queued for the worker. |
| Meeting chat | Realtime endpoint, event `participant_events.chat_message` | same live write; messages are stored on `Meeting.chat` before the 2xx |
| Participant join, leave, update, speech, camera, and screenshare | Realtime endpoint, events `participant_events.join`, `leave`, `update`, `speech_on`, `speech_off`, `webcam_on`, `webcam_off`, `screenshare_on`, `screenshare_off` | same route persists and queues `app/api/webhooks/recall/worker` before the 2xx. The worker runs `processRecallEvent`. When `QSTASH_WORKER_BASE_URL` is set, that worker stays on Railway. |
| Bot status (joining, in meeting, left, done, failed, recording denied) | Status change webhooks, configured in the Recall dashboard. They cannot be subscribed through `realtime_endpoints`. | same durable handoff → QStash worker → `processRecallEvent` |
| Calendar V2 updates | Dashboard webhooks `calendar.sync_events` and `calendar.update` | same route → QStash worker → `processCalendarWebhook` |
| Screenshare PNG frames | Recall sends `video_separate_png.data` over a websocket realtime endpoint. HTTP ingest is also accepted at `/api/webhooks/recall/video`. | The frame is persisted and queued before the 2xx. `storeScreenshareFrame` keeps only the latest screenshare, at most once every 5 seconds |
| Live feed failure | Dashboard webhook `realtime_endpoint.failed` | same route → worker → the meeting records that the live transcript stopped |

Recall's own guidance is to listen for status webhooks rather than poll the bot. We follow that. The Meetings page refreshes every 3 seconds while a meeting is active.

A meeting agent can use every app the owner assigned on the edit agent page. The live tools are Composio search, schema, and multi-execute, limited to those apps. Reads run automatically. Sends and bookings follow the owner's approval mode. A queued action is waiting for the owner's approval. A meeting with no agent gets no app tools. See [review-gaps.md](review-gaps.md).

When a meeting ends, hours past the plan are reported to Polar as `yed.meeting_minutes`. The meeting id is stored on `BillingCharge` and sent as Polar `external_id`, so a worker retry can finish a partial charge without billing twice. If the included-hours split cannot be read, the worker fails instead of reporting 0 overage.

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
   - `realtime_endpoint.failed`
3. Subscribe to these Calendar V2 events on the same endpoint:
   - `calendar.sync_events`
   - `calendar.update`
4. Set the webhook signing secrets, then redeploy:
   - Create a **workspace verification secret** on the Recall API keys page and put it in `RECALL_WORKSPACE_VERIFICATION_SECRET`. Realtime webhooks always use this secret and send `webhook-id`, `webhook-timestamp`, and `webhook-signature`.
   - Accounts created **before 15 December 2025** also sign dashboard status webhooks with a per-endpoint Svix secret and `svix-*` headers. Copy that endpoint secret (it starts with `whsec_`) into `RECALL_SVIX_WEBHOOK_SECRET`.
   - Accounts created **on or after 15 December 2025** sign dashboard status webhooks with the workspace verification secret and `webhook-*` headers. `RECALL_SVIX_WEBHOOK_SECRET` can stay empty on those accounts.
   - Incoming requests succeed if **any** configured secret verifies the signature. Set both secrets on a legacy account so status webhooks and realtime webhooks both verify.
5. Set `RECALL_API_KEY`. `RECALL_REGION` defaults to `us-west-2`.
6. Keep `PUBLIC_API_BASE_URL` and `QSTASH_CURRENT_SIGNING_KEY` / `QSTASH_NEXT_SIGNING_KEY` set. The worker needs them. When the worker runs on Railway, also set `QSTASH_WORKER_BASE_URL` to that public HTTPS origin so `/api/webhooks/recall/worker` can match the URL QStash signed.

If step 2 is missing, the Meetings page stays on "Joining" after the bot is in the call. Transcript words still arrive, and in that case the app now marks the meeting "Live" as soon as the first transcript words arrive, so the page does not stay stuck.

Rejected Recall webhooks (HTTP 401) and handoff failures (HTTP 503) log the event name, including `transcript.data`, so Vercel logs show whether those events arrived. Success traces such as `[recall] webhook received`, `[recall] stored transcript line`, `[recall] accepted live event`, `[recall] worker processed event`, `[meetings] created Recall bot`, and `[meetings] tool call` are commented out in the source so they can be restored later. There is no meeting debug environment flag. A duplicate delivery of an event that is already stored or being processed returns 200. The Meetings page poll only reads stored meetings. It does not download Recall's completed transcript. That backfill runs on `bot.done`, and again if someone downloads a transcript that is still empty.

Voice-agent failures can arrive before Yed has spoken. The meeting bot omits Deepgram `agent.greeting`, so Yed stays quiet until someone speaks, then the first model turn introduces Yed. `[recall] voice agent event` and `[meetings] voice agent event` still log `bot.fatal`, `bot.log`, `bot.output_log`, and `realtime_endpoint.failed` when the level is error or warning, including the Deepgram message when Recall puts it on the log. Info-level voice-agent lines are commented out. An error or warning is also saved on the meeting. Subscribe the dashboard webhook to `bot.fatal` and `realtime_endpoint.failed`. `bot.log` and `bot.output_log` are delivered on that same endpoint when the workspace emits them.

The live conversation does not run on Vercel or Railway. Recall connects the bot to Deepgram's Voice Agent. Deepgram runs listen, think, and speak from the settings in `lib/meetings/bot-payload.ts`. Think uses Deepgram's managed model from `lib/voice/think-provider.ts`. That helper omits `think.provider.temperature` for `claude-haiku-5-5`, `claude-sonnet-5`, `claude-sonnet-5-5`, and `gpt-5.5`, and sets `reasoning_mode: "none"` for `gpt-6-luna`, `gpt-6.1-terra`, `gpt-5.6-luna`, and `gpt-5.6-terra`. Google function schemas omit `additionalProperties`. Other models keep the previous provider block and closed object schemas. Deepgram calls Yed only when the model uses a tool, at `${PUBLIC_API_BASE_URL}/api/meetings/tools/[meetingId]/[name]`. Railway receives QStash worker jobs, including `/api/webhooks/recall/worker`, when `QSTASH_WORKER_BASE_URL` is set. Post-meeting follow-up planning can log AI SDK warnings on Railway. Those warnings are not the live meeting reply.

## Status mapping

| Recall event | Yed status | Meaning |
|---|---|---|
| scheduled `join_at` | `scheduled` | Bot will join later |
| `bot.joining_call` | `joining` | Bot is connecting |
| `bot.in_waiting_room` | `waiting_room` | Host must admit the bot |
| `bot.in_call_not_recording` | `in_meeting` | In the call, not yet recording |
| `bot.in_call_recording` | `live` | In the call and recording |
| first `transcript.data` | `live` (if still joining or in meeting) | Transcription is running |
| `bot.recording_permission_denied` | `recording_denied` | Host denied recording; the Meetings page shows the denial and Recall leaves after `recording_permission_denied_timeout` |
| `bot.call_ended` | `call_ended` | The bot left the call; the file is still being processed |
| `bot.done` | `done` | Processing complete; post-meeting media can be fetched |
| `bot.fatal` | `fatal` | Bot failed; see the error on the meeting |

## Scheduling and Calendar V2

- `join_at` on Create Bot is an optional ISO-8601 timestamp. Omit it to join immediately. A future time creates a scheduled bot.
- Calendar V2 uses Recall `/api/v2/calendars/` and `/api/v2/calendar-events/`. Yed runs the Google or Microsoft OAuth code flow, then creates the Recall calendar with the refresh token.
- Calendar auto-join is optional. The Meetings page hides the Calendar auto-join card, and does not call `/api/meetings/calendar`, unless a Google or Outlook OAuth client is configured. Set `RECALL_CALENDAR_AUTO_JOIN_ENABLED=0` to keep it hidden even after those credentials are added.
- Connect stays off until the matching OAuth client is configured:
  - Google: `GOOGLE_CALENDAR_OAUTH_CLIENT_ID`, `GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET`. Scopes: `calendar.events.readonly` and `userinfo.email`. Redirect URI: `https://<your-domain>/api/meetings/calendar/callback`.
  - Outlook: `MICROSOFT_OUTLOOK_OAUTH_CLIENT_ID`, `MICROSOFT_OUTLOOK_OAUTH_CLIENT_SECRET`. Scopes: `offline_access openid email Calendars.Read`. Same redirect URI.
- If `/api/meetings/calendar` is called while auto-join is off, it returns HTTP 200 with `{ enabled: false, calendars: [], events: [], providers: { google: false, outlook: false } }`.
- On `calendar.sync_events`, Yed lists events with `updated_at__gte` set to `last_updated_ts`, stores upcoming meetings, and calls Schedule Bot For Calendar Event (`POST /api/v2/calendar-events/{id}/bot/`) when auto-join is on and the event has a meeting URL.
- Turning auto-join off calls `DELETE /api/v2/calendar-events/{id}/bot/`. Disconnect calls `DELETE /api/v2/calendars/{id}/`.

## Visual presence and screenshare vision

- Optional `automatic_video_output` JPEG/Base64 avatar, or `output_media.camera` / `output_media.screenshare` webpage URLs.
- In a live meeting, `share_meeting_media` / `meetingShareMedia` start or stop Output Media (`POST`/`DELETE /api/v1/bot/{id}/output_media/`).
- Screenshare vision needs `inspectScreen`. The bot is created with `video_mixed_layout: gallery_view_v2` and `video_separate_png`. Recall delivers `video_separate_png.data` on a websocket. Set `RECALL_VIDEO_WEBSOCKET_URL` to a public `wss://` receiver that can accept Recall's connection and forward frames, or terminate TLS in front of `/api/webhooks/recall/video`. Webcam frames are ignored. Only the latest screenshare is stored.

## Post-meeting media

When `bot.done` arrives, the worker calls `GET /api/v1/bot/{id}` and stores which artifacts are ready. Signed download URLs expire, so they are not saved. After that, Yed downloads Recall's completed transcript from `media_shortcuts.transcript.data.download_url` and saves it on `Meeting.transcript` when the stored transcript is empty or shorter. The Meetings page poll does not run that backfill. A transcript download fills an empty completed meeting. Repeat backfill attempts are cached for a few minutes. If that later download recovers a transcript that was empty at `bot.done`, the follow-up is queued then. Fatal meetings with transcript lines are followed up too. See [follow-through.md](follow-through.md).

The Meetings page uses `GET /api/meetings/[id]/media?kind=video|audio|transcript|speaker_timeline|participants`. Video and audio are streamed through that route so the page can play them inline. Transcript downloads are a plain-text file with speaker names and timestamps. Speaker timeline opens as a plain-text summary. Participants still redirect to a fresh Recall URL.

Mixed video is produced by default. Mixed audio needs `recording_config.audio_mixed_mp3`, which Yed now requests on every bot.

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

## Meeting agents and templates

The Meetings page has an Agents tab. Saved agents keep their own role, voice, rules, and apps. The General assistant can join any meeting. Starting templates fill role, audience, tone, rules, escalation, and background; greeting is left blank so Yed uses the standard introduction. The owner can change everything before saving. Template ids stay stable. Templates live in `lib/meetings/agent-input.ts`. A custom agent greeting and prompts still use the same `{{business_name}}` tokens as Calls; Yed fills them from Settings → Business before the bot joins, and strips the token when the business name is empty.

Join from chat, the Meetings page, or a scheduled bot can carry a short public `purpose` and private `purposeInstructions`. The spoken introduction waits until the first person speaks. The live prompt is one templated brief in `lib/meetings/meeting-guide.ts`: identity, purpose, a first reply that is spoken once and never repeated after a tool returns, when to speak or stay quiet, and the tools actually available for that meeting. With a purpose, Yed says it is joining to discuss that topic. Without a purpose, a genuinely custom agent greeting is used; a greeting that still matches an old template is treated as blank. Calendar auto-join uses a short event title as the purpose and ignores generic titles, titles that contain links, and overly long titles. Calendar descriptions are not spoken. Already-scheduled Recall bots keep the payload they were created with.

## Live awareness

- Incoming meeting chat is stored on the meeting, shown on the Meetings page, and available to the speaking agent through `read_meeting_chat` and the live context attached to tool results.
- The participant roster tracks who is present, speaking, on camera, or sharing a screen. The Meetings page shows that roster. The speaking agent answers from the conversation and does not have to call a roster tool before a reply.
- `include_bot_in_recording.audio` is true so Recall can transcribe the agent's spoken lines. Perfect diarization is already on (`use_separate_streams_when_available: true`). Recall assigns that bot speech participant id `2147483647` and a null name; live `transcript.data` events and post-meeting backfill label those lines with the meeting's `botName`. Setting the flag also copies the bot into `audio_mixed_raw`. Recall warns that feeding that stream back into an agent causes a feedback loop. Yed uses `output_media.audio.kind` `"deepgram"` and does not consume `audio_mixed_raw`. The Deepgram output-media docs say Recall sends the agent "the meeting audio mix" and do not say whether that mix includes the bot's own audio when this flag is on.
- Function parameters sent to Deepgram keep `type`, `properties`, `required`, `description`, `enum`, and `items`. `minimum`, `maximum`, `format`, `pattern`, `propertyNames`, and an open `additionalProperties` schema are removed before the bot is created. Anthropic's strict tool schema returns HTTP 400 for `minimum`, `maximum`, `propertyNames`, and for `additionalProperties` set to anything other than `false`. Deepgram reports a failed think request as `THINK_REQUEST_FAILED` and, when every attempt fails, `FAILED_TO_THINK`, which speaks nothing. The meeting introduction is a model turn after the first person speaks, so a failed think can also silence that introduction. The tool still checks its own arguments when it runs.

## Transcript quality

- Recall sends one word per entry. Words are joined with spaces, and punctuation is attached to the word before it (`lib/meetings/transcript.ts`).
- Live `transcript.data` events append with an atomic SQL update, so two webhook deliveries cannot overwrite each other. A transcript value that is not an array is replaced with the new line instead of failing the webhook. If those live events never arrive, `bot.done` backfills from Recall's completed transcript JSON.
- Transcription uses Deepgram `nova-3` with the language hint `en`. The old `multi` hint mixed in words from other languages in English meetings. `MEETING_TRANSCRIPT_LANGUAGE` is a constant in `lib/meetings/bot-payload.ts`, not an environment variable. Change that constant if a meeting is in another language.
- Meeting tools are served at `/api/meetings/tools/[meetingId]/[name]`. The in-meeting agent can call `knowledgeSearch` before stating a policy, price, or FAQ answer, `inspect_screen` to read the latest screenshare, and `share_meeting_media` to show a webpage. The first reply is the introduction only: no other speech and no tool call. After that, a greeting or a direct question is answered out loud first.
- The live speaking agent keeps the meeting tools: chat, roster, business facts, knowledge, tasks, timers, memory files, time and date math, calculate, the silent owner ping, screenshare, leave, the owner's connected apps, and the skill tools.
- Only payments, deletions, phone calls and meeting joins wait for the owner's approval during a meeting.
- Transcripts saved before this fix still have words run together. They are not rewritten.

## Checking that it works

1. Start a meeting with a Google Meet link.
2. The card should go Joining → Live within a few seconds of the bot entering the call.
3. Speak a sentence. Yed should introduce itself once after that first turn, including when it joins a quiet room and waits. The transcript line should appear with normal spacing. On Vercel, `/api/webhooks/recall` still logs a rejected signature or a persist/enqueue failure. The success lines `[recall] webhook received` and `[recall] stored transcript line` are commented out. After the agent speaks, its lines should appear live and after backfill with the meeting bot name. Confirm the Deepgram agent does not echo or interrupt itself.
4. Type a chat message. It should appear on the Chat tab.
5. Join with a second participant. The roster should list who is in the call.
6. Remove the bot from the call. The card should move to Processing, then Completed.
7. After Completed, Watch video and Listen audio should play inline. Download transcript should save a readable `.txt` file, and Speaker timeline should open a readable summary.
