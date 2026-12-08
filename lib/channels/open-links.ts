// Links that open the person's messaging app already addressed to Kolu, with
// the link command filled in. Pure, so the browser and the tests share them.

export type OpenableProvider = "telegram" | "imessage";

// Telegram: the bot opens with the code as its start parameter, so the person
// only taps Start.
export function telegramOpenUrl(botUsername: string, code: string): string {
  const bot = botUsername.replace(/^@/, "");
  return `https://t.me/${encodeURIComponent(bot)}?start=${encodeURIComponent(code)}`;
}

// iMessage: a text to the Kolu number with "link CODE" already in the body.
// iPhones separate the body with "&", other phones with "?".
export function imessageOpenUrl(
  number: string,
  code: string,
  ios: boolean
): string {
  const body = encodeURIComponent(`link ${code}`);
  return `sms:${number}${ios ? "&" : "?"}body=${body}`;
}

export function openLinkFor(input: {
  code: string;
  imessageNumber: string | null;
  ios: boolean;
  provider: OpenableProvider;
  telegramBot: string | null;
}): string | null {
  if (input.provider === "telegram") {
    return input.telegramBot
      ? telegramOpenUrl(input.telegramBot, input.code)
      : null;
  }
  return input.imessageNumber
    ? imessageOpenUrl(input.imessageNumber, input.code, input.ios)
    : null;
}
