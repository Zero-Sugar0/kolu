import { PublicError } from "@/lib/public-error";

// Rules for knowledge entries. Pure, so they can be tested without a database.

export const KNOWLEDGE_TITLE_MAX = 160;
export const KNOWLEDGE_CONTENT_MAX = 8000;
export const KNOWLEDGE_TAGS_MAX = 10;
export const KNOWLEDGE_LIMIT_PER_OWNER = 500;

export type KnowledgeInput = {
  content: string;
  tags?: string[];
  title: string;
};

export function normalizeTags(tags: string[] | undefined): string[] {
  const cleaned = (tags ?? [])
    .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "-"))
    .filter((tag) => tag.length > 0 && tag.length <= 40);
  return [...new Set(cleaned)].slice(0, KNOWLEDGE_TAGS_MAX);
}

// Returns the entry in the form it is stored, or throws a message the owner or the
// agent can act on.
export function validateKnowledge(input: KnowledgeInput) {
  const title = input.title.trim();
  const content = input.content.trim();
  if (!title) {
    throw new PublicError("A knowledge entry needs a title.");
  }
  if (title.length > KNOWLEDGE_TITLE_MAX) {
    throw new PublicError(
      `The title is longer than ${KNOWLEDGE_TITLE_MAX} characters.`
    );
  }
  if (!content) {
    throw new PublicError("A knowledge entry needs content.");
  }
  if (content.length > KNOWLEDGE_CONTENT_MAX) {
    throw new PublicError(
      `The content is longer than ${KNOWLEDGE_CONTENT_MAX} characters.`
    );
  }
  return { content, tags: normalizeTags(input.tags), title };
}

// Words the search matches on, lower-cased, without very short noise words.
export function searchTerms(query: string): string[] {
  return [
    ...new Set(
      query
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((term) => term.length > 2)
    ),
  ].slice(0, 8);
}

// How well an entry matches the search terms: a title hit counts most, then tags,
// then content. Used to order results; zero means no match.
export function scoreEntry(
  entry: { content: string; tags: string[]; title: string },
  terms: string[]
): number {
  if (terms.length === 0) {
    return 0;
  }
  const title = entry.title.toLowerCase();
  const tags = entry.tags.join(" ").toLowerCase();
  const content = entry.content.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (title.includes(term)) {
      score += 3;
    }
    if (tags.includes(term)) {
      score += 2;
    }
    if (content.includes(term)) {
      score += 1;
    }
  }
  return score;
}
