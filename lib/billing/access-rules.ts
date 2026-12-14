import { creditCostFor, modelAllowedOnPlan } from "@/lib/billing/credit-rules";
import type { PlanId } from "@/lib/billing/plans";

// Who may chat, and with which models. Pure, so the rules are tested without a database.
// Every entry point that starts a model call uses decideChatAccess, so the rule lives in one place.

// Guests have no plan and no credit pool. They may use only these models, at a small
// hourly limit (see lib/ai/entitlements.ts).
export const GUEST_MODEL_IDS: readonly string[] = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "spacexai/grok-4.6",
];

export const GUEST_MESSAGES_PER_HOUR = 5;

export type ChatAccessCode = "plan:chat" | "model:chat" | "credits:chat";

export type ChatAccessDecision =
  | { ok: true }
  | { code: ChatAccessCode; ok: false };

export type ChatAccessInput = {
  // Credits left in the owner's current cycle. Ignored for guests.
  creditsLeft: number;
  modelId: string;
  // Null without an active subscription, or without a billing cycle.
  plan: PlanId | null;
  userType: "guest" | "regular";
};

// Regular owners need an active plan, a model on that plan, and enough credits for one
// step. Guests need only a model from GUEST_MODEL_IDS.
export function decideChatAccess(input: ChatAccessInput): ChatAccessDecision {
  if (input.userType === "guest") {
    return GUEST_MODEL_IDS.includes(input.modelId)
      ? { ok: true }
      : { code: "model:chat", ok: false };
  }
  if (!input.plan) {
    return { code: "plan:chat", ok: false };
  }
  const cost = creditCostFor(input.modelId);
  if (cost === null || !modelAllowedOnPlan(input.modelId, input.plan)) {
    return { code: "model:chat", ok: false };
  }
  if (input.creditsLeft < cost) {
    return { code: "credits:chat", ok: false };
  }
  return { ok: true };
}

// Whether an owner's data is refused. Only signed-in regular users without an active plan
// are refused. Signed-out requests and guests are left to the route's own checks.
export function refusesWithoutPlan(
  user: { id?: string; type?: string } | undefined,
  plan: PlanId | null
): boolean {
  return Boolean(user?.id) && user?.type === "regular" && !plan;
}

export type ChatModelChoice =
  | { modelId: string; ok: true }
  | { code: "model:chat"; ok: false };

// The model a chat turn runs on. A model the user may not use is refused, never replaced:
// the chat header shows the picked model, so the reply has to come from that model.
export function resolveChatModel(input: {
  allowedModelIds: ReadonlySet<string>;
  selectedChatModel: string;
  userType: "guest" | "regular";
}): ChatModelChoice {
  const allowed =
    input.userType === "guest"
      ? GUEST_MODEL_IDS.includes(input.selectedChatModel)
      : input.allowedModelIds.has(input.selectedChatModel);
  return allowed
    ? { modelId: input.selectedChatModel, ok: true }
    : { code: "model:chat", ok: false };
}
