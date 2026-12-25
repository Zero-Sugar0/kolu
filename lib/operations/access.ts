import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { canManageTeam, type WorkspaceRole } from "@/lib/workspace/rules";

export type OperationsActor = {
  role: WorkspaceRole;
  userId: string;
};

export async function requireOperationsActor(): Promise<
  | { actor: OperationsActor; error?: undefined }
  | { actor?: undefined; error: Response }
> {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return { error: denial };
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return {
      error: Response.json({ error: "unauthorized" }, { status: 401 }),
    };
  }
  return {
    actor: {
      role: session.user.role ?? "owner",
      userId: session.user.id,
    },
  };
}

export function requireOperationsManager(actor: OperationsActor) {
  if (!canManageTeam(actor.role)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  return null;
}
