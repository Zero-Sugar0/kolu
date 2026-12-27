// Turns a durable run's stream into UI message chunks for the browser.
//
// The SDK's createModelCallToUIChunkTransform forwards only the model's own
// parts. Tool steps also write UI chunks to the same run stream (document
// streaming, data-* parts), and the SDK drops those. This transform is the SDK
// one with a passthrough for data-* chunks. The attempt handling below follows
// the SDK's: a model step can run twice, and only one execution's parts are
// shown.

import { type ModelCallStreamPart, toUIMessageChunk } from "@ai-sdk/workflow";
import type { UIMessageChunk } from "ai";

export type RunStreamPart = ModelCallStreamPart | UIMessageChunk;

const isSet = <T>(value: T | null | undefined): value is T =>
  value !== undefined && value !== null;

type TaggedPart = {
  type: string;
  attemptId?: string;
  commitAttemptId?: string;
  writeId?: string;
};

// Tool steps write these chunks directly: data parts, the progress a tool
// yields as preliminary output, and files a tool sends to the person. The SDK
// converter has no case for them, so they are forwarded as they are. A file
// chunk from a tool is already in UI shape ({ type, url, mediaType }); the
// converter expects the model's shape and fails on it.
const TOOL_INPUT_TYPES = new Set([
  "tool-call",
  "tool-input-available",
  "tool-input-start",
]);

const TOOL_FOLLOWUP_TYPES = new Set([
  "tool-approval-request",
  "tool-error",
  "tool-output-available",
  "tool-output-denied",
  "tool-output-error",
  "tool-result",
]);

export function isCustomUIChunk(part: unknown): part is UIMessageChunk {
  if (typeof part !== "object" || part === null) {
    return false;
  }
  const { type } = part as { type?: unknown };
  return (
    typeof type === "string" &&
    (type.startsWith("data-") ||
      type === "file" ||
      type === "tool-approval-request" ||
      type === "tool-output-available" ||
      type === "tool-output-denied" ||
      type === "tool-output-error")
  );
}

function toolCallIdOf(part: TaggedPart): string | null {
  return "toolCallId" in part && typeof part.toolCallId === "string"
    ? part.toolCallId
    : null;
}

function toolNameOf(part: TaggedPart): string {
  if (
    "toolName" in part &&
    typeof part.toolName === "string" &&
    part.toolName
  ) {
    return part.toolName;
  }
  return "tool";
}

function toolInputOf(part: TaggedPart): unknown {
  return "input" in part ? part.input : {};
}

// How many executions of one model call are kept at once. More than two are
// not expected.
const MAX_RETAINED_ATTEMPTS = 3;
// How many written part ids are remembered for duplicate suppression.
const MAX_RETAINED_WRITE_IDS = 1024;

export function createChatChunkTransform({
  uiStartIndex = 0,
}: {
  uiStartIndex?: number;
} = {}): TransformStream<RunStreamPart, UIMessageChunk> {
  if (!Number.isSafeInteger(uiStartIndex) || uiStartIndex < 0) {
    throw new RangeError("uiStartIndex must be a non-negative safe integer");
  }

  // The client counts the chunks it has received, so every chunk counts here,
  // including the data chunks, and resumes skip the first uiStartIndex of them.
  let uiChunkIndex = 0;
  const enqueue = (
    controller: TransformStreamDefaultController<UIMessageChunk>,
    chunk: UIMessageChunk
  ) => {
    const index = uiChunkIndex;
    uiChunkIndex += 1;
    if (index >= uiStartIndex) {
      controller.enqueue(chunk);
    }
  };

  const ensureToolInput = (
    controller: TransformStreamDefaultController<UIMessageChunk>,
    part: TaggedPart
  ) => {
    const toolCallId = toolCallIdOf(part);
    if (
      !(toolCallId && TOOL_FOLLOWUP_TYPES.has(part.type)) ||
      seenToolCalls.has(toolCallId)
    ) {
      return;
    }
    // Approval continuations and tool steps can emit a result, error, denial,
    // or approval request before this stream has seen the matching input.
    // The UI reader throws AI_UIMessageStreamError without that input chunk.
    enqueue(controller, {
      input: toolInputOf(part),
      toolCallId,
      toolName: toolNameOf(part),
      type: "tool-input-available",
    });
    seenToolCalls.add(toolCallId);
  };

  const forward = (
    controller: TransformStreamDefaultController<UIMessageChunk>,
    part: TaggedPart
  ) => {
    const toolCallId = toolCallIdOf(part);
    if (toolCallId && TOOL_INPUT_TYPES.has(part.type)) {
      seenToolCalls.add(toolCallId);
    }
    ensureToolInput(controller, part);
    if (isCustomUIChunk(part)) {
      enqueue(controller, part);
      return;
    }
    const uiChunk = toUIMessageChunk(part as ModelCallStreamPart);
    if (uiChunk) {
      ensureToolInput(controller, uiChunk as unknown as TaggedPart);
      enqueue(controller, uiChunk);
    }
  };

  const seenToolCalls = new Set<string>();
  const attempts = new Map<string, TaggedPart[]>();
  let forwardedAttemptId: string | undefined;
  let withheldFrom: number | undefined;
  const forwardWithheld = (
    controller: TransformStreamDefaultController<UIMessageChunk>
  ) => {
    if (!isSet(withheldFrom) || !isSet(forwardedAttemptId)) {
      return;
    }
    const parts = attempts.get(forwardedAttemptId) ?? [];
    for (const withheld of parts.slice(withheldFrom)) {
      forward(controller, withheld);
    }
    withheldFrom = undefined;
  };

  let hasSeenAttemptBoundary = false;
  const seenWriteIds = new Set<string>();

  return new TransformStream<RunStreamPart, UIMessageChunk>({
    flush: (controller) => {
      forwardWithheld(controller);
      enqueue(controller, { type: "finish-step" });
      enqueue(controller, { type: "finish" });
    },
    start: (controller) => {
      enqueue(controller, { type: "start" });
      enqueue(controller, { type: "start-step" });
    },
    transform: (raw, controller) => {
      const part = raw as unknown as TaggedPart;

      if (isSet(part.writeId)) {
        if (seenWriteIds.has(part.writeId)) {
          return;
        }
        seenWriteIds.add(part.writeId);
        if (seenWriteIds.size > MAX_RETAINED_WRITE_IDS) {
          seenWriteIds.delete(seenWriteIds.values().next().value as string);
        }
      }

      if (isSet(part.commitAttemptId)) {
        hasSeenAttemptBoundary = true;
        const committed = attempts.get(part.commitAttemptId);
        if (isSet(committed)) {
          if (part.commitAttemptId === forwardedAttemptId) {
            forwardWithheld(controller);
          } else {
            enqueue(controller, { type: "reset-step" });
            for (const committedPart of committed) {
              forward(controller, committedPart);
            }
          }
          attempts.clear();
          forwardedAttemptId = undefined;
          withheldFrom = undefined;
        }
      }

      if (part.type === "commit-step") {
        return;
      }

      const { attemptId } = part;

      if (part.type === "reset-step") {
        hasSeenAttemptBoundary = true;
        withheldFrom = undefined;
        if (isSet(attemptId)) {
          attempts.set(attemptId, []);
          forwardedAttemptId = attemptId;
          while (attempts.size > MAX_RETAINED_ATTEMPTS) {
            attempts.delete(attempts.keys().next().value as string);
          }
        } else {
          attempts.clear();
          forwardedAttemptId = undefined;
        }
        forward(controller, part);
        return;
      }

      if (!isSet(attemptId)) {
        forward(controller, part);
        return;
      }

      if (!hasSeenAttemptBoundary) {
        hasSeenAttemptBoundary = true;
        attempts.set(attemptId, []);
        forwardedAttemptId = attemptId;
      }

      const retained = attempts.get(attemptId);
      retained?.push(part);

      if (attemptId === forwardedAttemptId) {
        if (part.type === "error" && isSet(retained)) {
          withheldFrom ??= retained.length - 1;
        }
        if (!isSet(withheldFrom)) {
          forward(controller, part);
        }
      }
    },
  });
}
