// Shared paging for lists. Kept free of React so it can be tested directly.

export const PAGE_SIZE_MEETINGS = 5;
export const PAGE_SIZE_CALLS = 12;

// Returns the page of items asked for, clamped so a list that shrinks (for
// example after a delete) never leaves the page empty.
export function pageOf<T>(items: T[], page: number, size: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(page, 1), pageCount);
  const start = (current - 1) * size;
  return {
    current,
    items: items.slice(start, start + size),
    pageCount,
  };
}
