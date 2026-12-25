import "server-only";

import type { ToolSet } from "ai";
import { createApproval } from "@/lib/missions/store";
import { actionIdempotencyKey } from "@/lib/policy/hash";
import {
  approvalReason,
  approvalSummary,
  evaluateBackgroundAction,
  parseBusinessPolicy,
} from "@/lib/policy/rules";
import { loadBusinessPolicy } from "@/lib/policy/store";
import type { BackgroundSurface } from "@/lib/policy/surfaces";

type GateContext = {
  chatId: string | null;
  missionId?: string | null;
  recipeRunId?: string | null;
  surface: BackgroundSurface;
  userId: string;
};

// Wraps every executable tool so high-impact actions are decided in code, not
// in the prompt. A queued action becomes a deduplicated approval request.
export async function gateBackgroundTools(
  tools: ToolSet,
  context: GateContext
): Promise<ToolSet> {
  const policy = await loadBusinessPolicy(context.userId);
  const gated: ToolSet = {};
  for (const [name, definition] of Object.entries(tools)) {
    gated[name] = gateOneTool(name, definition, context, policy.autoApprove);
  }
  return gated;
}

export function gateOneTool(
  name: string,
  definition: ToolSet[string],
  context: GateContext,
  autoApprove: readonly string[]
): ToolSet[string] {
  const original = definition as ToolSet[string] & {
    execute?: (input: unknown, options: unknown) => Promise<unknown>;
  };
  if (!original.execute) {
    return definition;
  }
  return {
    ...original,
    execute: async (input: unknown, options: unknown) => {
      const evaluated = evaluateBackgroundAction({
        name,
        payload: input,
        policy: parseBusinessPolicy({ autoApprove: [...autoApprove] }),
        surface: context.surface,
      });
      if (evaluated.decision === "run") {
        return original.execute?.(input, options);
      }
      const approval = await createApproval({
        action: evaluated.action,
        idempotencyKey: actionIdempotencyKey({
          name,
          payload: input,
          scope: context.recipeRunId ?? context.chatId ?? context.userId,
          surface: context.surface,
        }),
        missionId: context.missionId ?? null,
        payload: {
          chatId: context.chatId,
          input,
          recipeRunId: context.recipeRunId ?? null,
          surface: context.surface,
          toolName: name,
        },
        reason: approvalReason({
          action: evaluated.action,
          name,
          surface: context.surface,
        }),
        summary: approvalSummary(name, input),
        userId: context.userId,
      });
      return {
        approvalId: approval.id,
        expiresAt: approval.expiresAt?.toISOString() ?? null,
        note: "Queued for the owner's approval. Do not retry this action.",
        status: "queued_for_approval",
      };
    },
  } as ToolSet[string];
}
