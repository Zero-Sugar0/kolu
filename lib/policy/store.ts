import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { businessPolicy } from "@/lib/db/schema";
import {
  type BusinessPolicy,
  DEFAULT_BUSINESS_POLICY,
  parseBusinessPolicy,
} from "@/lib/policy/rules";

export async function loadBusinessPolicy(
  userId: string
): Promise<BusinessPolicy> {
  const [row] = await db
    .select()
    .from(businessPolicy)
    .where(eq(businessPolicy.userId, userId))
    .limit(1);
  if (!row) {
    return DEFAULT_BUSINESS_POLICY;
  }
  return parseBusinessPolicy({
    autoApprove: row.autoApprove,
    quietHours: row.quietHours,
  });
}

export async function saveBusinessPolicy(
  userId: string,
  input: unknown
): Promise<BusinessPolicy> {
  const policy = parseBusinessPolicy(input);
  await db
    .insert(businessPolicy)
    .values({
      autoApprove: policy.autoApprove,
      quietHours: policy.quietHours,
      userId,
    })
    .onConflictDoUpdate({
      set: {
        autoApprove: policy.autoApprove,
        quietHours: policy.quietHours,
        updatedAt: new Date(),
      },
      target: businessPolicy.userId,
    });
  return policy;
}
