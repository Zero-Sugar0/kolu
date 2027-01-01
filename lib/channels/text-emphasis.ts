// Photon's iMessage renderer shows *italic* as italic but leaves **bold** as raw
// asterisks, and Telegram gets the same text. Rewrites each **bold** span to
// *single* asterisks, which those renderers show as emphasis. Web chat and Slack
// keep the markdown as written.
export function singleAsteriskEmphasis(markdown: string): string {
  return markdown.replace(/\*\*(?=\S)([^*\n]*?\S)\*\*/g, "*$1*");
}

// Telegram's adapter renders markdown itself (bold, italic, links, lists, code), so it gets
// the markdown as written. Only iMessage needs the single-asterisk rewrite.
export function markdownForChannel(
  provider: string | undefined,
  text: string
): string {
  return provider === "imessage" ? singleAsteriskEmphasis(text) : text;
}

// The message body a channel post needs. A plain string is sent as plain text, so markdown
// would show as raw symbols. Telegram gets the markdown in a { markdown } body.
export function channelPostBody(
  provider: string | undefined,
  text: string
): string | { markdown: string } {
  return provider === "telegram" ? { markdown: text } : text;
}
