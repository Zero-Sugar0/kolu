// Composio tool hints used to decide whether an action only reads.
// Classification prefers tags such as readOnlyHint and destructiveHint, then
// HTTP method, then a conservative default. Name verbs are a last fallback
// when metadata is unavailable, so research stays fast after the first lookup.

export type ToolHints = {
  destructiveHint: boolean;
  httpMethod: string | null;
  readOnlyHint: boolean;
  tags: string[];
};

const HINT_CACHE = new Map<string, ToolHints>();
const HINT_TTL_MS = 10 * 60 * 1000;
const HINT_CACHE_AT = new Map<string, number>();

const READ_METHODS = new Set(["GET", "HEAD"]);

export function hintsFromMetadata(input: {
  tags?: unknown;
  method?: unknown;
  httpMethod?: unknown;
  annotations?: unknown;
}): ToolHints {
  const tags = Array.isArray(input.tags)
    ? input.tags.filter((tag): tag is string => typeof tag === "string")
    : [];
  const annotations =
    input.annotations && typeof input.annotations === "object"
      ? (input.annotations as Record<string, unknown>)
      : {};
  const readOnlyHint =
    tags.includes("readOnlyHint") || annotations.readOnlyHint === true;
  const destructiveHint =
    tags.includes("destructiveHint") || annotations.destructiveHint === true;
  const methodRaw = input.httpMethod ?? input.method;
  const httpMethod =
    typeof methodRaw === "string" ? methodRaw.trim().toUpperCase() : null;
  return { destructiveHint, httpMethod, readOnlyHint, tags };
}

export function hintsSayReadOnly(hints: ToolHints): boolean {
  if (hints.destructiveHint) {
    return false;
  }
  if (hints.readOnlyHint) {
    return true;
  }
  if (hints.httpMethod && READ_METHODS.has(hints.httpMethod)) {
    return true;
  }
  return false;
}

export function cachedToolHints(slug: string): ToolHints | null {
  const at = HINT_CACHE_AT.get(slug);
  if (!at || Date.now() - at > HINT_TTL_MS) {
    return null;
  }
  return HINT_CACHE.get(slug) ?? null;
}

export function rememberToolHints(slug: string, hints: ToolHints): void {
  HINT_CACHE.set(slug, hints);
  HINT_CACHE_AT.set(slug, Date.now());
}

export function clearToolHintsForTests(): void {
  HINT_CACHE.clear();
  HINT_CACHE_AT.clear();
}

type RawTool = {
  annotations?: unknown;
  httpMethod?: unknown;
  method?: unknown;
  slug?: unknown;
  tags?: unknown;
};

async function fetchHintsForSlugs(slugs: string[]): Promise<void> {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey || slugs.length === 0) {
    return;
  }
  try {
    const { Composio } = await import("@composio/core");
    const composio = new Composio({ apiKey });
    const tools = (await composio.tools.getRawComposioTools({
      tools: slugs,
    })) as RawTool[];
    for (const tool of tools) {
      if (typeof tool.slug !== "string") {
        continue;
      }
      rememberToolHints(tool.slug, hintsFromMetadata(tool));
    }
  } catch {
    // A lookup failure leaves the cache empty. Callers then use the
    // conservative path for research and the name fallback for approval.
  }
}

export async function prefetchToolHints(slugs: string[]): Promise<void> {
  const missing = [...new Set(slugs)].filter(
    (slug) => slug.length > 0 && !cachedToolHints(slug)
  );
  if (missing.length === 0) {
    return;
  }
  await fetchHintsForSlugs(missing);
}

export async function hintsForSlug(slug: string): Promise<ToolHints | null> {
  const cached = cachedToolHints(slug);
  if (cached) {
    return cached;
  }
  await prefetchToolHints([slug]);
  return cachedToolHints(slug);
}
