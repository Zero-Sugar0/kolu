import { getSession } from "next-auth/react";
import { YedError } from "@/lib/errors";

const basePath = () => process.env.NEXT_PUBLIC_BASE_PATH ?? "";

let pending: Promise<void> | null = null;

async function sessionExists(): Promise<boolean> {
  const response = await fetch(`${basePath()}/api/auth/session`, {
    cache: "no-store",
    credentials: "same-origin",
  });
  if (!response.ok) {
    return false;
  }
  const body = (await response.json()) as { user?: unknown } | null;
  return Boolean(body?.user);
}

async function createGuestSession(): Promise<void> {
  const response = await fetch(`${basePath()}/api/auth/guest`, {
    credentials: "same-origin",
    method: "POST",
  });
  if (response.status === 429) {
    throw new YedError("rate_limit:guest");
  }
  if (response.status === 403) {
    throw new YedError("forbidden:api");
  }
  if (!response.ok) {
    throw new YedError("unauthorized:chat");
  }
}

// Creates a guest only when the visitor takes an action that needs a user.
export async function ensureGuestSession(): Promise<void> {
  if (await sessionExists()) {
    return;
  }
  if (!pending) {
    pending = createGuestSession().finally(() => {
      pending = null;
    });
  }
  await pending;
  await getSession();
}
