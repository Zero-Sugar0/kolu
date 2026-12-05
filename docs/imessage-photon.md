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

## Limits

- Photon's Beta platform carries text and images only on iMessage.
- Photon refuses edits, deletes, and reactions on iMessage. Kolu does not
  send them.
- Replies are Markdown. Photon drops raw HTML.

## Serverless without a webhook

Webhooks are the default. A process without a public URL can receive messages
through Photon's WebSocket gateway instead. The route
`/api/photon/gateway` opens a listener when called with
`Authorization: Bearer $CRON_SECRET`. Call it from a scheduler more often than
a listener lasts (10 minutes). Set `CRON_SECRET` first, so only the scheduler
can start listeners on the API key.

## Test it

1. Generate a code in Settings and send `link CODE` from your own phone.
2. Expect "Linked. This conversation now shares your Kolu chat history."
3. Send a message, and check that the reply arrives.

Test from your own account. Two automated lines on the same project can keep
replying to each other.
