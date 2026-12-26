import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  loadApprovalMode,
  saveApprovalMode,
} from "@/lib/decisions/approval-mode";
import {
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
import { APPROVAL_MODES } from "@/lib/decisions/types";

const patchSchema = z.object({
  approvalMode: z.enum(APPROVAL_MODES),
});

async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function GET() {
  const userId = await currentUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({
    approvalMode: await loadApprovalMode(userId),
    decisionsEnabled: isDecisionsEnabled(),
    shadowMode: isDecisionsShadowMode(),
  });
}

export async function PATCH(request: Request) {
  const userId = await currentUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Check the approval mode." },
      { status: 400 }
    );
  }
  const approvalMode = await saveApprovalMode(userId, parsed.data.approvalMode);
  return Response.json({
    approvalMode,
    decisionsEnabled: isDecisionsEnabled(),
    shadowMode: isDecisionsShadowMode(),
  });
}
