import { FatalError, getStepMetadata, RetryableError } from "workflow";
import { isFatalHttpStatus } from "@/lib/workflows/step-status";

// Shared by the chat and event steps. A step error is either fatal (retrying
// cannot help: bad credentials, a rejected request) or retryable (a timeout, a
// rate limit, a server error). Logs carry the run's step name and step ID, so
// a stuck or failed turn can be traced from its logs.

type LogFields = Record<string, unknown>;

export function logStepEvent(
  level: "info" | "error",
  event: string,
  fields: LogFields
): void {
  const line = JSON.stringify({
    event,
    ...fields,
    ts: new Date().toISOString(),
  });
  if (level === "error") {
    console.error(line);
  } else {
    console.info(line);
  }
}

function httpStatusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return;
  }
  const { status, statusCode } = error as {
    status?: unknown;
    statusCode?: unknown;
  };
  const value = typeof status === "number" ? status : statusCode;
  return typeof value === "number" ? value : undefined;
}

// Returns the error the step should throw. A 4xx other than 408 and 429 is a
// client error, so it is fatal. Anything else is retried with growing delays.
export function classifyStepError(
  step: string,
  error: unknown
): FatalError | RetryableError {
  const { attempt = 1, stepId } = safeStepMetadata();
  const message = error instanceof Error ? error.message : String(error);
  const status = httpStatusOf(error);
  const fatal = isFatalHttpStatus(status);

  logStepEvent("error", "workflow.step.failed", {
    attempt,
    fatal,
    message: message.slice(0, 500),
    status,
    step,
    stepId,
  });

  if (fatal) {
    return new FatalError(message);
  }
  return new RetryableError(message, {
    retryAfter: Math.min(60_000, 2000 * 2 ** Math.max(0, attempt - 1)),
  });
}

// Runs a step body and turns any error into a classified one.
export async function withStepErrors<T>(
  step: string,
  body: () => Promise<T>
): Promise<T> {
  try {
    return await body();
  } catch (error) {
    throw classifyStepError(step, error);
  }
}

function safeStepMetadata(): { attempt?: number; stepId?: string } {
  try {
    const { attempt, stepId } = getStepMetadata();
    return { attempt, stepId };
  } catch {
    return {};
  }
}
