import "server-only";

import { redirect } from "next/navigation";
import { refusesWithoutPlan } from "@/lib/billing/access-rules";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { YedError } from "@/lib/errors";

// For route handlers that serve an owner's data. A signed-in regular user with no active
// plan gets the subscribe response, and the handler stops there. Signed-out requests and
// guests are left to the handler's own checks. Billing and account export do not call this.
export async function planDenial(
  session: { user?: { id?: string; type?: string } } | null
): Promise<Response | null> {
  const user = session?.user;
  if (!user?.id || user.type !== "regular") {
    return null;
  }
  const plan = await entitledPlanFor(user.id);
  return refusesWithoutPlan(user, plan)
    ? new YedError("plan:chat").toResponse()
    : null;
}

// For pages that show an owner's data. A signed-in regular user with no active plan is
// sent to billing, where they can subscribe.
export async function requirePlanPage(
  session: { user?: { id?: string; type?: string } } | null
): Promise<void> {
  const denial = await planDenial(session);
  if (denial) {
    redirect("/billing");
  }
}
