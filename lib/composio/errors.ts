// Maps Composio and connected-app failures into guidance the model can act on.
// Pure, so every surface can share the same taxonomy.

export type AppErrorKind =
  | "oauth"
  | "rate-limit"
  | "transient"
  | "permission"
  | "malformed"
  | "quota"
  | "unknown";

export type ClassifiedAppError = {
  guidance: string;
  kind: AppErrorKind;
  retryable: boolean;
};

function textOf(error: unknown): string {
  if (typeof error === "string") {
    return error;
  }
  if (error instanceof Error) {
    return `${error.name} ${error.message}`;
  }
  if (error && typeof error === "object") {
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error ?? "");
}

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== "object") {
    return null;
  }
  const record = error as Record<string, unknown>;
  for (const key of ["status", "statusCode", "code"]) {
    const value = record[key];
    if (typeof value === "number" && value >= 100 && value < 600) {
      return value;
    }
    if (typeof value === "string" && /^\d{3}$/.test(value)) {
      return Number(value);
    }
  }
  return null;
}

export function classifyAppError(error: unknown): ClassifiedAppError {
  const text = textOf(error).toLowerCase();
  const status = statusOf(error);

  if (
    status === 401 ||
    /unauthori[sz]ed|oauth|token expired|invalid_grant|reconnect|not connected|connection.*(expired|revoked)|auth.*fail/.test(
      text
    )
  ) {
    return {
      guidance:
        "The connected app's sign-in has expired or been disconnected. Do not retry the write. Tell the owner to reconnect that app, then wait.",
      kind: "oauth",
      retryable: false,
    };
  }
  if (
    status === 429 ||
    /rate.?limit|too many requests|quota exceeded/.test(text)
  ) {
    return {
      guidance:
        "The app rate-limited this call. Wait, then retry only if the action is a read. Do not retry a send, payment or other write until you have confirmed it did not already succeed.",
      kind: "rate-limit",
      retryable: true,
    };
  }
  if (
    (status !== null && status >= 500) ||
    /timeout|temporar|unavailable|econnreset|503|502|504/.test(text)
  ) {
    return {
      guidance:
        "The app failed temporarily. Retry a read once. For a write, first re-read the record to see whether the write already landed; never blindly retry a send or create.",
      kind: "transient",
      retryable: true,
    };
  }
  if (
    status === 403 ||
    /forbidden|permission|access denied|insufficient.?scope|not allowed/.test(
      text
    )
  ) {
    return {
      guidance:
        "This account does not have permission for that action. Do not retry. Tell the owner which app and which permission is missing.",
      kind: "permission",
      retryable: false,
    };
  }
  if (
    status === 400 ||
    status === 422 ||
    /invalid|malformed|validation|missing required|schema/.test(text)
  ) {
    return {
      guidance:
        "The arguments were rejected. Read the tool schema, fix the inputs, and try once with the corrected values. Do not repeat the same invalid call.",
      kind: "malformed",
      retryable: false,
    };
  }
  if (/plan|app calls included|used up/.test(text)) {
    return {
      guidance:
        "The plan's app-call allowance or subscription blocked this call. Do not retry. Tell the owner.",
      kind: "quota",
      retryable: false,
    };
  }
  return {
    guidance:
      "The app call failed. Read the error, diagnose it, and switch approach if needed. Do not claim the action succeeded.",
    kind: "unknown",
    retryable: false,
  };
}

export function appErrorResult(error: unknown): {
  error: string;
  kind: AppErrorKind;
  retryable: boolean;
} {
  const classified = classifyAppError(error);
  return {
    error: classified.guidance,
    kind: classified.kind,
    retryable: classified.retryable,
  };
}

export const APPS_SESSION_FAILURE =
  "Connected apps could not be loaded for this run. Do not invent app results. Tell the owner that apps are unavailable and ask them to reconnect if a needed app is involved.";
