import "server-only";

import {
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
import type { DecisionContext, DecisionKind } from "@/lib/decisions/types";

export type DecisionLogEntry = DecisionContext & {
  confidence?: number | null;
  kind: DecisionKind;
  latencyMs?: number | null;
  metadata?: Record<string, unknown> | null;
  modelId: string;
  outcome: string;
  probabilities?: unknown;
};

// Fire-and-forget. A logging failure must never change the caller's path.
export function logDecision(entry: DecisionLogEntry): void {
  if (!isDecisionsEnabled()) {
    return;
  }
  writeDecisionLog(entry).catch(() => undefined);
}

async function writeDecisionLog(entry: DecisionLogEntry): Promise<void> {
  const { db } = await import("@/lib/db/queries");
  const { decisionLog } = await import("@/lib/db/schema");
  await db.insert(decisionLog).values({
    chatId: entry.chatId ?? null,
    confidence: entry.confidence ?? null,
    kind: entry.kind,
    latencyMs: entry.latencyMs ?? null,
    metadata: entry.metadata ?? null,
    missionId: entry.missionId ?? null,
    modelId: entry.modelId,
    outcome: entry.outcome,
    probabilities: entry.probabilities ?? null,
    shadowMode: isDecisionsShadowMode(),
    userId: entry.userId ?? null,
  });
}
