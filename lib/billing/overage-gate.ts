import "server-only";

import {
  includedCallMinutes,
  includedMeetingHours,
} from "@/lib/billing/allowances";
import { OVERAGE_CAP_REACHED, overageCapReached } from "@/lib/billing/cap";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { monthlyUsage } from "@/lib/usage/usage";

export async function callOverageCapBlock(
  userId: string
): Promise<string | null> {
  if (!(await overageCapReached(userId))) {
    return null;
  }
  const plan = await entitledPlanFor(userId);
  const rows = await monthlyUsage(userId);
  const used =
    (rows.find((row) => row.kind === "voice_minute")?.quantity ?? 0) +
    (rows.find((row) => row.kind === "call_overage")?.quantity ?? 0);
  if (used >= includedCallMinutes(plan)) {
    return OVERAGE_CAP_REACHED;
  }
  return null;
}

export async function meetingOverageCapBlock(
  userId: string
): Promise<string | null> {
  if (!(await overageCapReached(userId))) {
    return null;
  }
  const plan = await entitledPlanFor(userId);
  const rows = await monthlyUsage(userId);
  const used = rows.find((row) => row.kind === "meeting_hour")?.quantity ?? 0;
  if (used >= includedMeetingHours(plan)) {
    return OVERAGE_CAP_REACHED;
  }
  return null;
}
