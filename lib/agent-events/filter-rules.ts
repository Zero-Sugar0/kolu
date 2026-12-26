import type { EventFilterRules } from "@/lib/db/schema";

function readPath(data: Record<string, unknown>, path: string): string {
  let current: unknown = data;
  for (const key of path.split(".")) {
    if (!current || typeof current !== "object") {
      return "";
    }
    current = (current as Record<string, unknown>)[key];
  }
  if (current === undefined || current === null) {
    return "";
  }
  return String(current);
}

// True when the event should be dropped before it burns automation quota.
export function eventMatchesFilter(
  data: Record<string, unknown>,
  rules: EventFilterRules | null | undefined
): boolean {
  if (!rules) {
    return true;
  }
  if (rules.include) {
    for (const [path, expected] of Object.entries(rules.include)) {
      if (readPath(data, path) !== expected) {
        return false;
      }
    }
  }
  if (rules.exclude) {
    for (const [path, blocked] of Object.entries(rules.exclude)) {
      if (readPath(data, path) === blocked) {
        return false;
      }
    }
  }
  return true;
}
