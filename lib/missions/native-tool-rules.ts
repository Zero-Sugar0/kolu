// How a mission's native tools are gated. Pure, so the mapping is testable.
// Anything not listed defaults to "commit_terms", which asks the owner first
// (see ACTION_CLASS), so a new tool is never run unseen by accident.
import type { MissionAction } from "@/lib/missions/rules";

const RESEARCH = new Set([
  "businessReport",
  "computerAccessibilityTree",
  "computerList",
  "dateMath",
  "getPlan",
  "getTime",
  "listMemoryFiles",
  "readMemoryFile",
  "sandboxFileLink",
  "sandboxList",
  "sandboxListFiles",
  "sandboxPreviewLink",
  "sandboxReadFile",
  "searchMemoryFiles",
]);

// Writes to the owner's own files and records. Reversible, so they run and are logged.
const DRAFT = new Set([
  "createPlan",
  "createTask",
  "sandboxEditFile",
  "writeMemoryFile",
]);

// Removing something always waits for the owner.
const DELETE = new Set([
  "deleteMemoryFile",
  "forgetMemory",
  "sandboxDelete",
  "sandboxDeleteFile",
  "sandboxMoveFile",
]);

// Running code or driving a machine always waits for the owner.
const RUN_CODE = /^(sandbox|computer)/;

export function classifyNativeTool(name: string): MissionAction {
  if (RESEARCH.has(name)) {
    return "research";
  }
  if (DRAFT.has(name)) {
    return "draft";
  }
  if (DELETE.has(name)) {
    return "delete";
  }
  if (RUN_CODE.test(name)) {
    return "run_code";
  }
  return "commit_terms";
}
