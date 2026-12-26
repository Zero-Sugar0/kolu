export { evaluateApprovalGate } from "@/lib/decisions/approval-gate";
export {
  loadApprovalMode,
  saveApprovalMode,
} from "@/lib/decisions/approval-mode";
export { logDecision } from "@/lib/decisions/audit";
export { decide, setDecisionTransportForTests } from "@/lib/decisions/client";
export {
  decisionGatewayApiKey,
  decisionModelId,
  decisionTimeoutMs,
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
export { criticalReason, isCriticalAction } from "@/lib/decisions/critical";
export { triageEvent } from "@/lib/decisions/event-triage";
export { checkSafety } from "@/lib/decisions/safety-guard";
export {
  groupSkillsByCategory,
  partitionSkillsForChoice,
  routedSkillPrompt,
  routeSkill,
  skillCategory,
  withRoutedSkill,
} from "@/lib/decisions/skill-router";
export {
  AUTO_APPROVE_RISK_MAX,
  AUTO_APPROVE_SAFE_MIN,
  EVENT_IGNORE_MIN,
  INJECTION_BLOCK_MIN,
  MAX_CHOICE_OPTIONS,
  SKILL_ROUTE_MIN,
} from "@/lib/decisions/thresholds";
export type {
  ApprovalMode,
  DecideResult,
  DecisionQuestion,
} from "@/lib/decisions/types";
export {
  APPROVAL_MODES,
  DEFAULT_APPROVAL_MODE,
  isApprovalMode,
} from "@/lib/decisions/types";
