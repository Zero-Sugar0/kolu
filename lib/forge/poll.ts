// Decides what a poll of an async task should do next. Pure, so it can be tested
// without the network or the queue.
//
// The gateway's task view (GET /tasks/{callId}) reports one of: pending,
// succeeded, failed, error. A pending task is polled again after retry_after
// seconds until max_wait elapses.

export type TaskView = {
  call_id?: string;
  state?: string;
  retry_after?: number | null;
  max_wait?: number | null;
  result_text?: string | null;
  result_url?: string | null;
  ttl_note?: string | null;
  billed?: boolean | null;
  error?: { message?: string; retryable?: boolean } | null;
};

export type PollDecision =
  | { kind: "wait"; delaySeconds: number }
  | {
      kind: "done";
      outcome: "succeeded" | "failed" | "error" | "expired";
      message: string;
    };

export const MIN_DELAY_SECONDS = 5;
export const MAX_DELAY_SECONDS = 600;
export const DEFAULT_DELAY_SECONDS = 30;
export const MAX_ATTEMPTS = 300;

export function clampDelay(seconds: number | null | undefined): number {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  ) {
    return DEFAULT_DELAY_SECONDS;
  }
  return Math.min(
    MAX_DELAY_SECONDS,
    Math.max(MIN_DELAY_SECONDS, Math.round(seconds))
  );
}

export function decidePoll(
  view: TaskView,
  options: { attempt: number; elapsedSeconds: number; maxWaitSeconds: number }
): PollDecision {
  const { attempt, elapsedSeconds, maxWaitSeconds } = options;

  if (view.state === "succeeded") {
    return {
      kind: "done",
      message: successMessage(view),
      outcome: "succeeded",
    };
  }
  if (view.state === "failed") {
    const billed = view.billed ? " The provider billed the attempt." : "";
    return {
      kind: "done",
      message: `The task failed.${billed}`,
      outcome: "failed",
    };
  }
  if (view.state === "error") {
    if (view.error?.retryable && attempt < MAX_ATTEMPTS) {
      return { delaySeconds: clampDelay(view.retry_after), kind: "wait" };
    }
    return {
      kind: "done",
      message: `The task could not be checked: ${view.error?.message ?? "unknown error"}.`,
      outcome: "error",
    };
  }

  const limit =
    view.max_wait && view.max_wait > 0 ? view.max_wait : maxWaitSeconds;
  if (elapsedSeconds >= limit || attempt >= MAX_ATTEMPTS) {
    return {
      kind: "done",
      message:
        "The task did not finish within the time it was given. It may still complete at the provider; check it with forgeTaskStatus.",
      outcome: "expired",
    };
  }
  return { delaySeconds: clampDelay(view.retry_after), kind: "wait" };
}

function successMessage(view: TaskView): string {
  const parts = ["The task finished."];
  if (view.result_url) {
    parts.push(`Result: ${view.result_url}`);
  }
  if (view.result_text) {
    const text = view.result_text;
    parts.push(text.length > 4000 ? `${text.slice(0, 4000)}… (cut)` : text);
  }
  if (view.ttl_note) {
    parts.push(view.ttl_note);
  } else if (view.result_url) {
    parts.push("Result links expire, so download the file soon.");
  }
  return parts.join("\n\n");
}

export type PollMessage = {
  attempt: number;
  callId: string;
  chatId?: string;
  label: string;
  maxWaitSeconds: number;
  startedAt: number;
  userId: string;
};
