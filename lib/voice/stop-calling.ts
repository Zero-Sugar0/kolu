// Detect a request to stop being called or contacted. Pure, so tests can
// check the phrases without placing a call.

const STOP_PATTERNS = [
  /\bstop calling\b/i,
  /\bdo not call\b/i,
  /\bdon't call\b/i,
  /\bdont call\b/i,
  /\bnever call\b/i,
  /\bstop contacting\b/i,
  /\bdo not contact\b/i,
  /\bdon't contact\b/i,
  /\bremove me\b/i,
  /\btake me off\b/i,
  /\bunsubscribe\b/i,
  /\bdo not call (me|this number|again)\b/i,
];

export function isStopCallingRequest(text: string): boolean {
  const value = text.trim();
  if (!value) {
    return false;
  }
  return STOP_PATTERNS.some((pattern) => pattern.test(value));
}

export function turnsAskToStopCalling(
  turns: { role?: unknown; text?: unknown }[]
): boolean {
  for (const turn of turns) {
    if (turn.role !== "user") {
      continue;
    }
    if (typeof turn.text === "string" && isStopCallingRequest(turn.text)) {
      return true;
    }
  }
  return false;
}
