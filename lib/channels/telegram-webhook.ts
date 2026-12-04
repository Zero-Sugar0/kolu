import "server-only";

// Telegram only sends a bot its messages after the bot's webhook is set with
// Telegram. Nothing else in the app does this, so "/link" messages never
// arrive until this runs. See https://core.telegram.org/bots/api#setwebhook.

const API = "https://api.telegram.org";

export function getPublicAppOrigin(): string | null {
  const configured =
    process.env.PUBLIC_API_BASE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null);
  if (!configured) {
    return null;
  }
  try {
    const url = new URL(configured);
    if (
      url.protocol !== "https:" ||
      /^(localhost|127\.0\.0\.1)$/i.test(url.hostname)
    ) {
      return null;
    }
    return `${url.origin}${url.pathname.replace(/\/$/, "")}`;
  } catch {
    return null;
  }
}

export async function registerTelegramWebhook(): Promise<
  { ok: true; url: string } | { ok: false; error: string }
> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN;
  if (!token || !secretToken) {
    return {
      error: "Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET_TOKEN first.",
      ok: false,
    };
  }
  const origin = getPublicAppOrigin();
  if (!origin) {
    return {
      error:
        "Set PUBLIC_API_BASE_URL to this app's public HTTPS address first.",
      ok: false,
    };
  }
  const url = `${origin}/api/webhooks/telegram`;

  const response = await fetch(`${API}/bot${token}/setWebhook`, {
    body: JSON.stringify({
      allowed_updates: ["message"],
      secret_token: secretToken,
      url,
    }),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
  const body = (await response.json().catch(() => null)) as {
    description?: string;
    ok?: boolean;
  } | null;
  if (!response.ok || !body?.ok) {
    return {
      error: `Telegram refused the webhook: ${body?.description ?? response.status}`,
      ok: false,
    };
  }
  return { ok: true, url };
}
