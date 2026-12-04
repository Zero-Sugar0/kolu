export type DaytonaRetryOptions = {
  attempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (milliseconds: number) => Promise<void>;
};

const CAPACITY_ERROR_PATTERNS = [
  /no runner in region .+ can accept a start right now/i,
  /no runner (?:is )?available[^.]*start/i,
  /runner capacity[^.]*unavailable/i,
];

function errorMessages(error: unknown): string[] {
  const messages: string[] = [];
  const seen = new Set<unknown>();
  let current: unknown = error;

  for (let depth = 0; depth < 5 && current && !seen.has(current); depth += 1) {
    seen.add(current);
    if (current instanceof Error) {
      messages.push(current.message);
      current = current.cause;
      continue;
    }
    if (typeof current === "object") {
      const value = current as {
        message?: unknown;
        cause?: unknown;
        response?: { data?: { message?: unknown } };
      };
      if (typeof value.message === "string") {
        messages.push(value.message);
      }
      if (typeof value.response?.data?.message === "string") {
        messages.push(value.response.data.message);
      }
      current = value.cause;
      continue;
    }
    if (typeof current === "string") {
      messages.push(current);
    }
    break;
  }

  return messages;
}

/**
 * Retry only Daytona's explicit runner-capacity rejection. Generic network or
 * server errors are not retried because a command may already have run.
 */
export function isDaytonaCapacityError(error: unknown) {
  const message = errorMessages(error).join("\n");
  return CAPACITY_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

export function withDaytonaCapacityRetry<T>(
  operation: () => Promise<T>,
  options: DaytonaRetryOptions = {}
): Promise<T> {
  const attempts = Math.max(1, options.attempts ?? 4);
  const initialDelayMs = Math.max(0, options.initialDelayMs ?? 500);
  const maxDelayMs = Math.max(initialDelayMs, options.maxDelayMs ?? 4000);
  const sleep =
    options.sleep ??
    ((milliseconds: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, milliseconds)));

  const runAttempt = (attempt: number): Promise<T> =>
    Promise.resolve()
      .then(operation)
      .catch(async (error): Promise<T> => {
        if (attempt === attempts || !isDaytonaCapacityError(error)) {
          throw error;
        }
        await sleep(Math.min(initialDelayMs * 2 ** (attempt - 1), maxDelayMs));
        return runAttempt(attempt + 1);
      });

  return runAttempt(1);
}
