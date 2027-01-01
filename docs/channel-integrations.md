# Connecting Telegram and Slack to Yed

Yed uses the Chat SDK webhook adapters. A linking code is only the final pairing step: the provider must first deliver the direct message to Yed's webhook.

WhatsApp and iMessage use the same Redis state and linking flow. Their provider setup is in [whatsapp.md](whatsapp.md) and [imessage-photon.md](imessage-photon.md).

## Shared deployment configuration

Set these server-side environment variables on the same deployment that serves Yed:

- `REDIS_URL`: required by the Chat SDK state adapter for Slack, Telegram, WhatsApp, and iMessage. A missing value makes the webhook return 503.
- `CHANNEL_TRANSCRIPTION_MODEL`: optional. Voice notes use `microsoft/mai-transcribe-2.5` unless this names another AI Gateway transcription model. Set `off` to leave voice notes unread.
- `PUBLIC_API_BASE_URL`: the public HTTPS origin of the production app, with no trailing slash. Example: `https://yed.example.com`. On Vercel, Yed can fall back to `VERCEL_PROJECT_PRODUCTION_URL`, but setting this explicitly avoids pointing a provider at the wrong deployment.

Redeploy after changing environment variables. Do not expose any of these values to the browser.

## Telegram

Set:

- `TELEGRAM_BOT_TOKEN`: token from BotFather.
- `TELEGRAM_WEBHOOK_SECRET_TOKEN`: a random secret token used to authenticate Telegram webhook deliveries.

In Yed, open **Settings → Channels** and press **Connect bot to Yed** or generate a Telegram linking code. Yed calls Telegram's `setWebhook` API for:

```text
https://YOUR_DOMAIN/api/webhooks/telegram
```

The webhook is configured with `allowed_updates: ["message"]` and the secret token. Refresh channel status; it should show the webhook URL matching the expected URL and no recent delivery error.

Outbound Telegram messages are formatted as HTML by [`lib/channels/telegram-html.ts`](../lib/channels/telegram-html.ts) and sent with the Bot API. Chat SDK still receives the webhook. See [telegram-formatting.md](telegram-formatting.md). If missions run on the Railway worker, redeploy that worker with the same commit.

Then open a private chat with the bot, press **Start**, and send the generated command exactly as shown, for example `/link A1B2C3D4E5F6`. Telegram delivers `/start` and `/link` as bot commands, including the deep-link form `/start CODE`. Yed answers those commands in a private chat with the same pairing or linking reply as a plain `Hi`. In a group, slash commands from people who are not already linked stay ignored.

## Slack

Set:

- `SLACK_BOT_TOKEN`: the Bot User OAuth Token (`xoxb-...`).
- `SLACK_SIGNING_SECRET`: the app's signing secret from Slack **Basic Information**.

In the Slack app configuration:

1. Under **Event Subscriptions**, enable events and set the Request URL to `https://YOUR_DOMAIN/api/webhooks/slack`.
2. Subscribe to the bot event **`message.im`**. This is required for direct messages; subscribing only to `app_mention` or channel messages will not deliver a private DM containing a linking code.
3. Under **OAuth & Permissions**, grant the bot at least `im:history` and `chat:write`. The Chat SDK's standard manifest also includes `im:read` and `users:read`.
4. Reinstall the app to the workspace after changing scopes or event subscriptions.

Slack sends a URL-verification challenge when the Request URL is saved. The Yed route delegates that request to the Chat SDK webhook handler. After Slack marks the URL verified, open a direct message with the installed bot and send the generated command exactly as shown, for example `link A1B2C3D4E5F6`.

The Settings page can verify that the bot token works with Slack's `auth.test` API, but Slack does not expose the app's event-subscription configuration through that bot-token check. A valid token alone does **not** prove that direct messages are being delivered. Confirm `message.im` and the verified Request URL in the Slack app settings.

## Expected behavior

1. Yed Settings generates a provider-specific code that expires after 10 minutes and can only be used once.
2. The user sends the code to the bot in a private conversation. On Telegram that command is `/link CODE` or `/start CODE`. A first `/start` or other private slash command from an unlinked user gets the pairing instructions.
3. Yed replies with either a successful link confirmation or a specific invalid/expired/already-linked/rate-limited message.
4. The linked conversation appears under **Connected conversations** in Yed Settings.

If the bot gives no reply at all, check the deployment's function logs for `[slack-webhook]`, `[telegram-webhook]`, and `[channels]`. If the webhook route is never reached, the problem is provider configuration or URL delivery. A private Telegram `/start` or `/link` that logs `[channels] slash command received` and then stays silent is a handler bug, not a webhook URL problem. If `[channels] inbound message` appears, delivery works and the remaining failure is in Yed's handler or database path.
