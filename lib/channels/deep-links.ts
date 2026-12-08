import "server-only";
import { normalizeIMessageNumber } from "@/lib/channels/providers";

const BOT_NAME_TTL_MS = 60 * 60_000;
let botName: { at: number; username: string } | null = null;

// The Telegram bot's username, for the t.me link. Asked from Telegram once an
// hour, not on every click. Null when the bot token is missing or Telegram refuses.
export async function telegramBotUsername(): Promise<string | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return null;
  }
  if (botName && Date.now() - botName.at < BOT_NAME_TTL_MS) {
    return botName.username;
  }
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      cache: "no-store",
    });
    const body = (await response.json()) as {
      ok?: boolean;
      result?: { username?: string };
    };
    const username = body.ok ? body.result?.username : undefined;
    if (!username) {
      return null;
    }
    botName = { at: Date.now(), username };
    return username;
  } catch {
    return null;
  }
}

// The number people text to link iMessage, in the form a phone can open.
export function imessageNumberForLinks(): string | null {
  return normalizeIMessageNumber(process.env.PHOTON_IMESSAGE_NUMBER);
}
