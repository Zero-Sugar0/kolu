import "server-only";

import { auth } from "@/app/(auth)/auth";
import { entitledPlanFor } from "@/lib/billing/subscriptions";

// The signed-in owner, or null. Guest sessions cannot use voice.
export async function currentOwner(): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return null;
  }
  return session.user.id;
}

// An owner who may use the agent: signed in, not a guest, and on an active plan.
export async function currentPlanOwner(): Promise<string | null> {
  const userId = await currentOwner();
  if (!userId) {
    return null;
  }
  return (await entitledPlanFor(userId)) ? userId : null;
}

export function unauthorized() {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export function badInput(message: string) {
  return Response.json({ error: message }, { status: 400 });
}
