// Photon's iMessage renderer shows *italic* as italic but leaves **bold** as raw
// asterisks, and Telegram gets the same text. Rewrites each **bold** span to
// *single* asterisks, which those renderers show as emphasis. Web chat and Slack
// keep the markdown as written.
export function singleAsteriskEmphasis(markdown: string): string {
  return markdown.replace(/\*\*(?=\S)([^*\n]*?\S)\*\*/g, "*$1*");
}
