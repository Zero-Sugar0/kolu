# iMessage (Photon) setup

Kolu reaches iMessage through Photon's Beta platform. Photon's adapter receives
messages and sends replies. Kolu links a person's iMessage account to their
Kolu account in the same way as Slack and Telegram.

## What you need

1. A Photon Beta project and a project API key with `project:read` and
   `project:write`.
2. The iMessage channel connected in Photon's Beta dashboard.
3. Environment variables on the deployment:
   - `PHOTON_PROJECT_ID`
   - `PHOTON_API_KEY`
   - `PHOTON_WEBHOOK_SECRET`, the signing secret of the webhook destination
4. A webhook destination in Photon that points to
   `https://<your-domain>/api/webhooks/photon` and subscribes to
   `message.received`.

Without the first two variables, the iMessage card in Settings reports that
iMessage is off and the rest of Kolu works as before.

## Linking

A person opens Settings → Channels, generates an iMessage code, and sends
`link CODE` to the Kolu iMessage number. Codes expire after 10 minutes and can
be used once.

## Events

Photon's webhook is subscribed to `message.received` only. Photon delivers
reactions, edits and deletions as content inside that event, so no other
subscription is needed. Kolu handles each one:

- **Messages** start a reply, as on Slack and Telegram. In a group, a mention
  starts a conversation, and later messages in that thread are answered for
  linked people only.
- **Typing.** Kolu shows the typing indicator while the agent works, and sends it
  again every few seconds until the reply is ready.
- **Read receipts.** The message is marked as read when Kolu receives it.
- **Acknowledgement.** Kolu adds a 👀 reaction while it works and removes it when
  the reply is sent. Platforms that refuse reactions, such as iMessage, skip it.
- **Thumbs up and down** on an agent reply are recorded as the same feedback the
  web app records. Removing the reaction clears it.
- **Edits** update the user's message in Kolu. The agent does not answer again.
- **Deletions** remove the user's message from Kolu, with its feedback.

Not built yet: downloading attachments into the chat (Kolu names them only),
sending attachments from the agent, and importing earlier conversation history
from the platform (Kolu's own history is used).

## Limits

- Photon's Beta platform carries text and images only on iMessage.
- Photon refuses edits, deletes, and reactions on iMessage. Kolu does not
  send them.
- Replies are Markdown. Photon drops raw HTML.

## Gateway fallback (optional)

Webhooks are the default. For a deployment where Photon cannot reach the
webhook, the WebSocket gateway receives the same messages. QStash runs
`/api/photon/gateway` every five minutes, and each run listens for four
minutes, which fits the 300-second limit on Hobby. The route verifies QStash's
signature, the same as Kolu's other QStash routes.

Create the schedule once, after `PUBLIC_API_BASE_URL` and `QSTASH_TOKEN` are set:

    pnpm exec tsx --conditions=react-server scripts/photon-gateway-schedule.ts

Running it again does not add another schedule.

## Test it

1. Generate a code in Settings and send `link CODE` from your own phone.
2. Expect "Linked. This conversation now shares your Kolu chat history."
3. Send a message, and check that the reply arrives.

Test from your own account. Two automated lines on the same project can keep
replying to each other.
