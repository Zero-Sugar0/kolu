// Stall detection and cap handoff for agent loops. A run that hits a step cap
// or repeats the same tool call is unfinished work, never a completed reply.

export type LoopStopReason = "finished" | "step-cap" | "stall";

export type ToolCallLike = {
  input?: unknown;
  toolName?: string;
};

export type LoopStepLike = {
  text?: string;
  toolCalls?: ToolCallLike[];
  toolResults?: { output?: unknown; toolName?: string }[];
};

export type LoopInspection = {
  remainingHint: string;
  stalled: boolean;
  stallReason: string | null;
  stepCount: number;
  stoppedBy: LoopStopReason;
};

const REPEAT_LIMIT = 2;
const NO_PROGRESS_STEPS = 3;

function callKey(call: ToolCallLike): string {
  return `${call.toolName ?? ""}:${stable(call.input)}`;
}

function stable(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stable(item)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(
    ([left], [right]) => left.localeCompare(right)
  );
  return `{${entries
    .map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`)
    .join(",")}}`;
}

function resultFailed(output: unknown): boolean {
  if (!output || typeof output !== "object") {
    return false;
  }
  const record = output as Record<string, unknown>;
  return (
    record.successful === false ||
    (record.error !== undefined &&
      record.error !== null &&
      record.error !== false &&
      record.error !== "")
  );
}

export function detectStall(steps: LoopStepLike[]): string | null {
  const keys: string[] = [];
  for (const step of steps) {
    for (const call of step.toolCalls ?? []) {
      keys.push(callKey(call));
    }
  }
  if (keys.length >= REPEAT_LIMIT) {
    const last = keys.at(-1);
    const previous = keys.at(-2);
    if (last && last === previous) {
      return `Repeated the same tool call with the same arguments: ${last.slice(0, 180)}`;
    }
  }

  if (steps.length >= NO_PROGRESS_STEPS) {
    const tail = steps.slice(-NO_PROGRESS_STEPS);
    const noTools = tail.every((step) => (step.toolCalls ?? []).length === 0);
    const allFailed = tail.every((step) => {
      const results = step.toolResults ?? [];
      return (
        results.length > 0 && results.every((item) => resultFailed(item.output))
      );
    });
    if (noTools && tail.every((step) => !(step.text ?? "").trim())) {
      return `${NO_PROGRESS_STEPS} consecutive steps made no tool call and wrote no reply.`;
    }
    if (allFailed) {
      return `${NO_PROGRESS_STEPS} consecutive steps returned only tool errors.`;
    }
  }
  return null;
}

export function inspectLoop(input: {
  maxSteps: number;
  steps: LoopStepLike[];
}): LoopInspection {
  const stallReason = detectStall(input.steps);
  const hitCap = input.steps.length >= input.maxSteps;
  let stoppedBy: LoopStopReason = "finished";
  if (stallReason) {
    stoppedBy = "stall";
  } else if (hitCap) {
    stoppedBy = "step-cap";
  }
  return {
    remainingHint:
      stoppedBy === "finished"
        ? ""
        : "The job is unfinished. Continue from the last verified tool result.",
    stalled: Boolean(stallReason),
    stallReason,
    stepCount: input.steps.length,
    stoppedBy,
  };
}

export function capHandoffNote(input: {
  inspection: LoopInspection;
  surface: string;
  text: string;
}): string {
  if (input.inspection.stoppedBy === "finished") {
    return input.text;
  }
  const done = input.text.trim() || "No written summary was produced.";
  const reason =
    input.inspection.stoppedBy === "stall"
      ? `The ${input.surface} run stalled: ${input.inspection.stallReason}`
      : `The ${input.surface} run hit its ${input.inspection.stepCount}-step cap before the work was finished.`;
  return [
    done,
    "",
    reason,
    "What was done is above. What remains still needs another turn or a mission.",
    "This is not a completed result. Continue the unfinished work rather than treating it as done.",
  ].join("\n");
}

export function stallStopWhen() {
  return ({ steps }: { steps: LoopStepLike[] }) => detectStall(steps) !== null;
}
