// Match an agent app slug to a connected Composio toolkit slug.
// The edit page stores the catalog slug. google-calendar and googlecalendar
// are the same app after punctuation is removed.

export function toolkitSlugKey(slug: string): string {
  return slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function matchConnectedToolkitSlugs(
  requested: string[],
  connected: Iterable<string>
): string[] {
  const byKey = new Map<string, string>();
  for (const slug of connected) {
    byKey.set(toolkitSlugKey(slug), slug);
  }
  const matched: string[] = [];
  for (const slug of requested) {
    const found = connectedHas(connected, slug)
      ? slug
      : byKey.get(toolkitSlugKey(slug));
    if (found && !matched.includes(found)) {
      matched.push(found);
    }
  }
  return matched;
}

function connectedHas(connected: Iterable<string>, slug: string): boolean {
  for (const item of connected) {
    if (item === slug) {
      return true;
    }
  }
  return false;
}
