// Recall sends one word per entry without spaces, so words must be joined with
// a space. Punctuation and contractions are then attached to the word before.
export function transcriptTextFromWords(
  words: Array<{ text?: string | null }>
): string {
  return words
    .map((word) => (word.text ?? "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+([,.!?;:%)\]])/g, "$1")
    .replace(/([([])\s+/g, "$1")
    .replace(/\s+'\s*/g, "'")
    .replace(/\s{2,}/g, " ")
    .trim();
}
