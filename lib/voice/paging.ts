// Reads every page of a list in a fixed order, using the last id of each page as the
// cursor for the next. Stops on a short page. Pure, so it can be tested without a
// database: `fetchPage` is given the cursor (null for the first page) and returns up to
// `size` ids in ascending order.
export async function readAllPages(
  fetchPage: (after: string | null) => Promise<string[]>,
  size: number
): Promise<string[]> {
  const all: string[] = [];
  let after: string | null = null;
  for (;;) {
    // biome-ignore lint/performance/noAwaitInLoops: pages depend on the previous cursor
    const page = await fetchPage(after);
    all.push(...page);
    if (page.length < size) {
      return all;
    }
    after = page.at(-1) ?? null;
    if (after === null) {
      return all;
    }
  }
}
