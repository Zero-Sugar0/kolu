// Hybrid ranking for keyword and vector scores. Pure, so tests can lock it.

export type RankedHit<T> = {
  item: T;
  keyword: number;
  vector: number;
};

export function hybridScore(keyword: number, vector: number): number {
  return keyword * 0.45 + vector * 0.55;
}

export function rankHybrid<T>(hits: RankedHit<T>[], limit: number): T[] {
  return [...hits]
    .map((hit) => ({
      item: hit.item,
      score: hybridScore(hit.keyword, hit.vector),
    }))
    .filter((hit) => hit.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map((hit) => hit.item);
}

export function keywordScore(haystack: string, query: string): number {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 1);
  if (terms.length === 0) {
    return 0;
  }
  const text = haystack.toLowerCase();
  const matched = terms.filter((term) => text.includes(term)).length;
  return matched / terms.length;
}
