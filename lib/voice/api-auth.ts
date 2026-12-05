import "server-only";

import { auth } from "@/app/(auth)/auth";

// The signed-in owner, or null. Guest sessions cannot use voice.
export async function currentOwner(): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return null;
  }
  return session.user.id;
}

export function unauthorized() {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export function badInput(message: string) {
  return Response.json({ error: message }, { status: 400 });
}
