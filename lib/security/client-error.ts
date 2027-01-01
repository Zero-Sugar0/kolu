import { randomBytes } from "node:crypto";
import { isPublicClientError, publicErrorStatus } from "@/lib/public-error";

export type ClientErrorBody = {
  error: string;
  ref?: string;
};

export type ClientErrorResult = ClientErrorBody & {
  status: number;
};

function referenceId(): string {
  return randomBytes(4).toString("hex");
}

function zodMessage(error: Error): string {
  if (
    "issues" in error &&
    Array.isArray(error.issues) &&
    error.issues[0] &&
    typeof error.issues[0] === "object" &&
    error.issues[0] !== null &&
    "message" in error.issues[0] &&
    typeof error.issues[0].message === "string"
  ) {
    return error.issues[0].message;
  }
  return error.message;
}

// Turns a caught failure into a client-safe payload. Intentional validation
// and typed domain errors keep their message. Everything else is logged with
// a short reference id.
export function clientSafeError(
  error: unknown,
  fallback: string,
  logLabel: string,
  fallbackStatus = 500
): ClientErrorResult {
  if (isPublicClientError(error)) {
    const message =
      error.name === "ZodError" ? zodMessage(error) : error.message;
    return {
      error: message,
      status: publicErrorStatus(error, 400),
    };
  }
  const ref = referenceId();
  console.error(`[${logLabel}] ${ref}`, error);
  return {
    error: `${fallback} Reference: ${ref}.`,
    ref,
    status: fallbackStatus,
  };
}

export function clientSafeErrorResponse(
  error: unknown,
  fallback: string,
  logLabel: string,
  fallbackStatus = 500
): Response {
  const result = clientSafeError(error, fallback, logLabel, fallbackStatus);
  const body: ClientErrorBody = result.ref
    ? { error: result.error, ref: result.ref }
    : { error: result.error };
  return Response.json(body, { status: result.status });
}

export function clientSafeActionError(
  error: unknown,
  fallback: string,
  logLabel: string
): { error: string } {
  return { error: clientSafeError(error, fallback, logLabel).error };
}
