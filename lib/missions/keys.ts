// Pure helpers for matching events to missions. No server-only imports, so
// they can be tested directly.

const MIN_KEY = 3;
const MAX_KEY = 200;
const MAX_KEYS = 200;

// The strings in an event that could name a thread, order, ticket or contact.
// Only plain values count, so a long body of text is not matched.
export function candidateKeys(data: unknown): string[] {
  const found = new Set<string>();
  const visit = (value: unknown, depth: number) => {
    if (found.size >= MAX_KEYS || depth > 6) {
      return;
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed.length >= MIN_KEY && trimmed.length <= MAX_KEY) {
        found.add(trimmed);
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item, depth + 1);
      }
      return;
    }
    if (value && typeof value === "object") {
      for (const item of Object.values(value)) {
        visit(item, depth + 1);
      }
    }
  };
  visit(data, 0);
  return [...found];
}
