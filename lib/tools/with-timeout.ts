// Runs a promise with a time limit. If it takes longer, the fallback is returned, so one slow
// tool cannot hold up a live call or meeting. Pure apart from the timer, so it is tested.

export async function withTimeout<T>(
  work: Promise<T>,
  limitMs: number,
  fallback: T
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), limitMs);
  });
  try {
    return await Promise.race([work, limit]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
