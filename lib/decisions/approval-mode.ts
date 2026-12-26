import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import {
  type ApprovalMode,
  DEFAULT_APPROVAL_MODE,
  isApprovalMode,
} from "@/lib/decisions/types";

let approvalModeForTests: ApprovalMode | null = null;

export function setApprovalModeForTests(mode: ApprovalMode | null): void {
  approvalModeForTests = mode;
}

export async function loadApprovalMode(userId: string): Promise<ApprovalMode> {
  if (approvalModeForTests) {
    return approvalModeForTests;
  }
  try {
    const [row] = await db
      .select({ approvalMode: user.approvalMode })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    return isApprovalMode(row?.approvalMode)
      ? row.approvalMode
      : DEFAULT_APPROVAL_MODE;
  } catch {
    return DEFAULT_APPROVAL_MODE;
  }
}

export async function saveApprovalMode(
  userId: string,
  mode: ApprovalMode
): Promise<ApprovalMode> {
  await db
    .update(user)
    .set({ approvalMode: mode, updatedAt: new Date() })
    .where(eq(user.id, userId));
  return mode;
}
