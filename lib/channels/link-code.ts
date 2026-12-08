import { createHash, randomBytes } from "node:crypto";

export const CHANNEL_LINK_CODE_TTL_MS = 10 * 60_000;
export const CHANNEL_LINK_CODE_COOLDOWN_MS = 30_000;
export const CHANNEL_LINK_ATTEMPT_WINDOW_MS = 10 * 60_000;
export const CHANNEL_LINK_MAX_ATTEMPTS = 5;

// "/start CODE" is what Telegram sends when a t.me/<bot>?start=CODE link opens.
const LINK_CODE_PATTERN =
  /^(?:\/)?(?:link|start)(?:@[A-Za-z0-9_]+)?\s+([A-F0-9]{12})$/i;

export function generateChannelLinkCode() {
  return randomBytes(6).toString("hex").toUpperCase();
}

export function hashChannelLinkCode(code: string) {
  return createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}

export function parseChannelLinkCommand(text: string) {
  return LINK_CODE_PATTERN.exec(text.trim())?.[1]?.toUpperCase() ?? null;
}

export function isChannelLinkCodeUsable({
  consumedAt,
  expiresAt,
  now,
}: {
  consumedAt: Date | null;
  expiresAt: Date;
  now: Date;
}) {
  return consumedAt === null && expiresAt.getTime() > now.getTime();
}

export function isChannelLinkRateLimited(attempts: number) {
  return attempts > CHANNEL_LINK_MAX_ATTEMPTS;
}

// Rebuilds the text of a slash command, so "/link" and its code can be read by
// the same parser as a plain "link CODE" message.
export function slashCommandText(command: string, args: string): string {
  return [command, args].filter(Boolean).join(" ").trim();
}
