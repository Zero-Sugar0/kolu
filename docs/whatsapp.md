# WhatsApp (Meta Business Cloud)

Yed receives and sends WhatsApp messages through Meta's WhatsApp Business Cloud
API. A person links their WhatsApp to their Yed account by messaging Yed's
business number, just as on iMessage, Slack and Telegram.

## For the operator

1. Create a Meta app at developers.facebook.com/apps (Business type) and add the
   WhatsApp product.
2. Copy these from the Meta dashboard into the deployment's environment:
   - `WHATSAPP_APP_SECRET` from App Settings → Basic
   - `WHATSAPP_ACCESS_TOKEN` from WhatsApp → API Setup. For production, use a
     permanent System User token; the one shown on API Setup is temporary.
   - `WHATSAPP_PHONE_NUMBER_ID` from WhatsApp → API Setup
3. Choose a random string for `WHATSAPP_VERIFY_TOKEN`.
4. Set `WHATSAPP_BUSINESS_NUMBER` to the business number people will message.
   Yed shows it on the Channels page.
5. Set `REDIS_URL`. The WhatsApp webhook returns 503 without it.
6. Deploy, then in Meta under WhatsApp → Configuration set the callback URL to
   `<PUBLIC_API_BASE_URL>/api/webhooks/whatsapp`, set the verify token to
   `WHATSAPP_VERIFY_TOKEN`, and subscribe to the `messages` and `user_id_update`
   webhook fields.
7. Optional, for updates outside the 24-hour window: create a utility template in
   WhatsApp Manager with one body variable, wait for approval, and set
   `WHATSAPP_UPDATE_TEMPLATE` to its name (and `WHATSAPP_UPDATE_TEMPLATE_LANGUAGE`
   if it is not English). Without it, an update to a person whose 24-hour window
   has closed is not delivered, and the error is logged.

The Channels page shows WhatsApp as "not set up yet" until the credentials and
the business number are in place. It does not show these steps to users.

## For users

Open Yed → Settings → Channels, generate a WhatsApp code, then message the
business number from your phone and send `link CODE` as the first message. Codes
expire after 10 minutes and work once.

## What WhatsApp supports here

- **Text, Markdown and replies.** Markdown is converted to WhatsApp formatting.
  Messages longer than 4096 characters are split automatically.
- **Typing and read receipts.** Yed shows typing while the agent works and marks
  the person's message as read. Typing only works after an inbound message, which
  is always the case for a reply.
- **Reactions.** A thumbs up or down on an agent reply is recorded as feedback. Yed
  adds 👀 while it works and removes it when the reply is sent.
- **Photos, documents and voice notes.** Incoming media is downloaded (up to 25 MB
  on Meta's side, 20 MB on Yed's) and stored. HEIC photos are converted to JPEG.
  Voice notes are transcribed with `CHANNEL_TRANSCRIPTION_MODEL`.
- **Files from the agent.** PDFs, CSVs and text files are sent as documents. WhatsApp
  allows one media item per message, so several files arrive as separate messages.
- **Edits and deletions.** WhatsApp does not allow editing or deleting messages, so
  Yed does not receive those events.

## Limits

- Free-form messages are allowed only within 24 hours of the person's last message.
  Replies are always within that window. Updates outside it need the template above.
- Interactive buttons and CTA link messages are not used.
- A person's identifier can change (Meta's business-scoped user IDs). The adapter
  keeps the conversation together when that happens, but it needs the
  `user_id_update` field subscribed to follow the change.

## Checking it works

Message the business number from your own phone, not from another automated
account. Send `link CODE` first, then a normal message to confirm replies arrive.
