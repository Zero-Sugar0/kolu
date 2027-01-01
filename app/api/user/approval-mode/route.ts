import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  forbiddenManager,
  memberUserId,
  unauthorizedMember,
  workspaceManagerId,
} from "@/lib/auth/member-access";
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

export async function GET() {
  const session = await auth();
  const userId = memberUserId(session);
  if (!userId) {
    return unauthorizedMember();
  }
  return Response.json({
    approvalMode: await loadApprovalMode(userId),
    decisionsEnabled: isDecisionsEnabled(),
    shadowMode: isDecisionsShadowMode(),
  });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!memberUserId(session)) {
    return unauthorizedMember();
  }
  const userId = workspaceManagerId(session);
  if (!userId) {
    return forbiddenManager();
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
