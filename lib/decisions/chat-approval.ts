import "server-only";

import { chuskyApprovalRules } from "@/lib/ai/tools/chuskybrowser/approval-rules";
import { isDecisionsEnabled } from "@/lib/decisions/config";
import { unifiedApprovalDecision } from "@/lib/decisions/unified";
import { classifyBackgroundTool } from "@/lib/policy/classify";
import { requireSkillBeforeAction } from "@/lib/skills/require";

type ApprovalDecision = "user-approval" | "approved";

const BASE_RULES: Record<
  string,
  (input: Record<string, unknown>) => ApprovalDecision
> = {
  ...chuskyApprovalRules,
  callPlace: () => "user-approval",
};

export async function decideChatToolApproval(input: {
  chatId?: string | null;
  payload: Record<string, unknown>;
  toolName: string;
  untrustedContent?: string | null;
  userId: string;
  userRequest?: string | null;
}): Promise<ApprovalDecision> {
  // If a relevant skill is not loaded, let execute return skill_required
  // instead of asking the owner to approve an action that cannot run yet.
  const skill = await requireSkillBeforeAction({
    chatId: input.chatId,
    payload: input.payload,
    scope: input.chatId ?? input.userId,
    toolName: input.toolName,
    userId: input.userId,
  });
  if (!skill.ok) {
    return "approved";
  }

  if (!isDecisionsEnabled()) {
    const base = BASE_RULES[input.toolName];
    return base ? base(input.payload) : "approved";
  }

  const action = classifyBackgroundTool(input.toolName, input.payload);
  const decision = await unifiedApprovalDecision({
    action,
    chatId: input.chatId,
    name: input.toolName,
    payload: input.payload,
    untrustedContent:
      input.untrustedContent ?? JSON.stringify(input.payload ?? {}),
    userId: input.userId,
    userRequest: input.userRequest,
  });
  return decision.allow ? "approved" : "user-approval";
}

// Chat tools that wait for the owner. When decisions are off, this is the
// same map as toolApprovalRules. When they are on, every mutating tool is
// listed by the caller and the three modes decide.
export function toolApprovalRulesFor(
  userId: string,
  toolNames: string[] = Object.keys(BASE_RULES),
  chatId?: string | null,
  userRequest?: string | null
) {
  const names = isDecisionsEnabled()
    ? [...new Set([...Object.keys(BASE_RULES), ...toolNames])]
    : Object.keys(BASE_RULES);
  const wrapped: Record<
    string,
    (input: Record<string, unknown>) => Promise<ApprovalDecision>
  > = {};
  for (const name of names) {
    wrapped[name] = async (payload) =>
      decideChatToolApproval({
        chatId,
        payload,
        toolName: name,
        userId,
        userRequest,
      });
  }
  return wrapped;
}
