// Master switches for System 1 decisions. One env var turns the whole engine
// and the chat-input control off together, so the rest of the app runs as before.

export const DEFAULT_DECISION_MODEL = "typesafe-ai/jev-1.16.0";
export const DEFAULT_DECISION_TIMEOUT_MS = 1500;
export const DECISION_RETRY_LIMIT = 1;
export const DECISIONS_GATEWAY_URL =
  "https://ai-gateway.vercel.sh/v1/decisions";

function normalized(value: string | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

// Default ON. Set DECISIONS_ENABLED=0 or false to hide the chat icon and make
// every lib/decisions function a no-op: no network, no database, no errors.
export function isDecisionsEnabled(): boolean {
  const value = normalized(process.env.DECISIONS_ENABLED);
  return value !== "0" && value !== "false";
}

// Runs Jev and writes DecisionLog rows, but does not change routing or approvals.
export function isDecisionsShadowMode(): boolean {
  const value = normalized(process.env.DECISIONS_SHADOW_MODE);
  return value === "1" || value === "true";
}

export function decisionModelId(): string {
  const configured = process.env.DECISION_MODEL?.trim();
  return configured && configured.length > 0
    ? configured
    : DEFAULT_DECISION_MODEL;
}

export function decisionTimeoutMs(): number {
  const configured = Number(process.env.DECISION_TIMEOUT_MS);
  return Number.isInteger(configured) && configured > 0
    ? configured
    : DEFAULT_DECISION_TIMEOUT_MS;
}

export function decisionGatewayApiKey(): string | undefined {
  const primary = process.env.AI_GATEWAY_API_KEY?.trim();
  if (primary) {
    return primary;
  }
  const fallback = process.env.VERCEL_AI_GATEWAY_API_KEY?.trim();
  return fallback && fallback.length > 0 ? fallback : undefined;
}
