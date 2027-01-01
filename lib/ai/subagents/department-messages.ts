import type { ModelMessage } from "ai";

// Each checkpoint runs a small fixed number of model steps. Later chunks do
// not inherit the unused budget from earlier chunks.
export const DEPARTMENT_CHUNK_STEPS = 3;

export function departmentChunkBudget(
  stepsDone: number,
  maxSteps: number
): number {
  const remaining = Math.max(0, maxSteps - stepsDone);
  return Math.min(DEPARTMENT_CHUNK_STEPS, remaining);
}

export function seedDepartmentMessages(
  prior: ModelMessage[],
  task: string
): ModelMessage[] {
  if (prior.length > 0) {
    return prior;
  }
  return [{ content: task, role: "user" }];
}

// Keep the earlier conversation and append every message this chunk produced.
// `response.messages` is only the last step, so callers must pass
// `responseMessages`.
export function messagesAfterChunk(
  prior: ModelMessage[],
  responseMessages: ModelMessage[] | undefined
): ModelMessage[] {
  if (!responseMessages || responseMessages.length === 0) {
    return prior;
  }
  return [...prior, ...responseMessages];
}

export function stepsTakenInChunk(
  stepCount: number | undefined,
  budget: number
): number {
  if (typeof stepCount === "number" && stepCount > 0) {
    return Math.min(stepCount, budget);
  }
  return budget;
}
