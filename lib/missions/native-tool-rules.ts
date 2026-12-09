// How a mission's native tools are gated. Pure, so the mapping is testable.
// Anything not listed uses the name-based rules, which ask the owner first, so a
// new tool that touches the owner's world is never run unseen by accident.
import { classifyToolName, type MissionAction } from "@/lib/missions/rules";

// Tools that act on the outside world, classified by what they do.
const EXPLICIT: Record<string, MissionAction> = {
  callGet: "research",
  callOptions: "research",
  callPlace: "send_outreach",
  forgeBalance: "research",
  forgeCallResult: "research",
  forgeGet: "research",
  forgeSearch: "research",
  forgeTaskStatus: "research",
  meetingJoin: "book_meeting",
  meetingLeave: "draft",
  meetingList: "research",
  meetingSendChat: "send_outreach",
  reachDiscover: "research",
  reachInspect: "research",
  reachRunStatus: "research",
};

const RESEARCH = new Set([
  "invoiceList",
  "businessReport",
  "computerAccessibilityTree",
  "computerList",
  "dateMath",
  "getPlan",
  "getTime",
  "approvalList",
  "approvalStatus",
  "knowledgeRead",
  "knowledgeSearch",
  "listMemory",
  "listTasks",
  "invoiceList",
  "listMemoryFiles",
  "readMemoryFile",
  "sandboxFileLink",
  "sandboxList",
  "sandboxListFiles",
  "sandboxPreviewLink",
  "sandboxReadFile",
  "searchMemoryFiles",
]);

// Writes the agent makes. The sandbox and the computer are the agent's own machine,
// so their writes and their code run freely. Writes to the owner's memory and plan
// run and are logged.
// The agent\'s own bookkeeping, and writes to the owner\'s plan, tasks and memory.
// Reversible, so they run.
const DRAFT = new Set([
  "invoiceCreate",
  "invoiceMarkSent",
  "invoicePdf",
  "invoiceRecordPayment",
  "invoiceSendRequest",
  "createPlan",
  "createTask",
  "replanSteps",
  "updatePlanStep",
  "updateTask",
  "writeMemoryFile",
]);

// Removing the owner's own records always waits for the owner.
const DELETE = new Set(["deleteMemoryFile", "forgetMemory", "invoiceVoid"]);

// The agent's own machine: running code, driving the desktop, and its files.
const AGENT_MACHINE = /^(sandbox|computer)/;

export function classifyNativeTool(name: string): MissionAction {
  if (RESEARCH.has(name)) {
    return "research";
  }
  if (DRAFT.has(name) || AGENT_MACHINE.test(name)) {
    return "draft";
  }
  if (DELETE.has(name)) {
    return "delete";
  }
  return EXPLICIT[name] ?? classifyToolName(name);
}
