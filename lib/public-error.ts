// Errors whose message is safe to show to the signed-in owner. API routes
// and server actions return these as-is. Every other failure is logged with
// a short reference id and replaced with a generic message.

export class PublicError extends Error {
  readonly status: number;

  constructor(
    message: string,
    options?: ErrorOptions & {
      status?: number;
    }
  ) {
    super(message, options);
    this.name = "PublicError";
    this.status = options?.status ?? 400;
  }
}

const PUBLIC_ERROR_NAMES = new Set([
  "AppsServiceError",
  "BillingNotConfiguredError",
  "CalendarError",
  "MemoryFileExistsError",
  "PublicError",
  "UploadError",
  "YedError",
]);

export function isPublicClientError(error: unknown): error is Error {
  if (!(error instanceof Error)) {
    return false;
  }
  if (error.name === "ZodError") {
    return true;
  }
  return PUBLIC_ERROR_NAMES.has(error.name);
}

export function publicErrorStatus(
  error: Error,
  fallbackStatus: number
): number {
  if ("status" in error && typeof error.status === "number") {
    return error.status;
  }
  if ("statusCode" in error && typeof error.statusCode === "number") {
    return error.statusCode;
  }
  return fallbackStatus;
}
