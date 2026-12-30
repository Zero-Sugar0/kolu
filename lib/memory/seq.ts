// Run async work one item at a time so embedding and extraction stay rate-limited.
export async function forEachSeq<T>(
  items: readonly T[],
  visit: (item: T) => Promise<void>
): Promise<void> {
  const [head, ...tail] = items;
  if (head === undefined) {
    return;
  }
  await visit(head);
  await forEachSeq(tail, visit);
}
