"use client";

// Last-resort boundary for the chat routes. A broken tool card should already
// stay inside its own notice; this keeps a later render error from blanking
// the whole app shell.
export default function ChatError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background px-4"
      data-error-digest={error.digest}
    >
      <p className="font-medium text-sm">This chat could not be shown.</p>
      <button
        className="rounded-lg border border-border px-3 py-1.5 text-sm"
        onClick={reset}
        type="button"
      >
        Try again
      </button>
    </div>
  );
}
