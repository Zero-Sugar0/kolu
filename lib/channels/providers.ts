// The messaging channels Kolu can link. Pure, so the database schema, the bot,
// and the Settings page all read the same list.
export const CHANNEL_PROVIDERS = ["slack", "telegram", "imessage"] as const;

export type ChannelProvider = (typeof CHANNEL_PROVIDERS)[number];

// Chat SDK thread IDs start with the adapter's name. Photon is the adapter for
// iMessage, SMS, WhatsApp, and email, but Kolu links only the iMessage channel.
const THREAD_PREFIX_PROVIDERS: Record<string, ChannelProvider> = {
  photon: "imessage",
  slack: "slack",
  telegram: "telegram",
};

export function providerForThreadId(threadId: string): ChannelProvider | null {
  const prefix = threadId.split(":", 1)[0] ?? "";
  return THREAD_PREFIX_PROVIDERS[prefix] ?? null;
}

// Photon needs a project and an API key. Without them the adapter cannot start,
// so the bot must leave it out rather than fail for every channel.
export function photonConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(env.PHOTON_PROJECT_ID && env.PHOTON_API_KEY);
}

// The number people text to reach the iMessage channel. Photon shows it in full,
// but it is often pasted with spaces, dashes or brackets. Returns the number in
// the form users type, or null when the value is not a complete number.
export function normalizeIMessageNumber(
  raw: string | undefined | null
): string | null {
  if (!raw) {
    return null;
  }
  const compact = raw.trim().replace(/[\s\-().]/g, "");
  return /^\+[1-9]\d{6,14}$/.test(compact) ? compact : null;
}
