const SECRET =
  /\b(password|passwd|api[_ -]?key|secret|otp|one[- ]time code|card number|cvv|ssn)\b/i;
const CARD = /\b(?:\d[ -]*?){13,19}\b/;
const LONG_BODY = 400;

export function looksLikeSecret(text: string): boolean {
  return SECRET.test(text) || CARD.test(text);
}

export function isSafeMemoryFact(input: {
  content: string;
  key: string;
}): boolean {
  const content = input.content.trim();
  const key = input.key.trim();
  if (!content || !key) {
    return false;
  }
  if (content.length > LONG_BODY) {
    return false;
  }
  if (looksLikeSecret(content) || looksLikeSecret(key)) {
    return false;
  }
  if (key.startsWith("decision:")) {
    return false;
  }
  return true;
}

export function normalizeMemoryKey(key: string): string {
  return key
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
