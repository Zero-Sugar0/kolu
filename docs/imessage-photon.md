# iMessage (Photon Beta)

Yed receives and sends iMessage through Photon's Beta platform. A person links
their iMessage to their Yed account by texting Yed's number, just as Slack and
Telegram linking works.

## For the operator

1. Create a Photon Beta project and an API key with `project:read` and
   `project:write`.
2. In Photon's Beta dashboard, connect the iMessage channel. Note the number it
   gives you.
3. Set these on the deployment:
   - `PHOTON_PROJECT_ID` and `PHOTON_API_KEY`, from the project
   - `PHOTON_IMESSAGE_NUMBER`, the number from step 2. Yed shows it to users.
   - `PUBLIC_API_BASE_URL`, this app's public address
   - `REDIS_URL`. The Photon webhook returns 503 without it.
4. In the dashboard, create a webhook destination with the URL
   `<PUBLIC_API_BASE_URL>/api/webhooks/photon`. Subscribe it to
   `message.received`. Photon returns a signing secret (`whsec_...`).
5. Set `PHOTON_WEBHOOK_SECRET` to that secret, then redeploy.

Yed's Channels page shows iMessage as "not set up yet" until all of these are
in place. It does not show these steps to users.

## For users

Open Yed → Settings → Channels, generate an iMessage code, then text the
number Yed shows, and make the first message `link CODE`. Codes expire after
10 minutes and work once.

Photon's shared iMessage lines reply only in a conversation that the person
started, so the first message must come from the person, not from Yed.

## What iMessage supports on Photon's Beta

Photon's Beta platform supports, on iMessage: text, attachments, voice messages,
replies, read receipts, and typing indicators. Tapbacks, polls, and message
effects are only on Photon's Stable platform.

So on iMessage Yed does not get reaction feedback or the 👀 acknowledgement,
because they are tapbacks. Yed skips them without an error. Edits and deletions
from the person are not supported on iMessage Beta either.

Incoming files are saved to Vercel Blob and shown in the chat, the same as files
sent on the web. Voice notes are transcribed with `microsoft/mai-transcribe-2.5`
through the AI Gateway; set `CHANNEL_TRANSCRIPTION_MODEL` to use another model, or
to `off` to keep voice notes unread. A turn with images goes to a model that can
see them: the default model if it accepts images, otherwise a vision model from
the chat's list.

The agent can create a file and send it with `sendFile`: text, Markdown, CSV, JSON
or PDF. In a channel the file is posted to the conversation, and a platform that
cannot carry it (iMessage on Photon's beta takes text and images only) receives
the link instead.

## Events

Photon's webhook is subscribed to `message.received` only. Photon delivers
reactions, edits, and deletions inside that event where the channel supports
them, and Yed handles each one. On Telegram and Slack, feedback, edits and
deletions work as described for those platforms.

## Checking it works

Text the number from your own phone, not from another automated line in the same
project. Two automated lines can keep replying to each other.
