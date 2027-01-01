// How a mission's native tools are gated. Pure, so the mapping is testable.
// Unknown names use the name-based rules. Payments, deletions, calls, meeting
// joins, and outbound sends follow the owner's approval mode when decisions
// are on.
import { classifyToolName, type MissionAction } from "@/lib/missions/rules";

// Tools that act on the outside world, classified by what they do.
const EXPLICIT: Record<string, MissionAction> = {
  callGet: "research",
  callOptions: "research",
  callPlace: "place_call",
  forgeBalance: "research",
  forgeCallResult: "research",
  forgeGet: "research",
  forgeSearch: "research",
  forgeTaskStatus: "research",
  meetingCalendarList: "research",
  meetingInspectScreen: "research",
  meetingJoin: "join_meeting",
  meetingLeave: "draft",
  meetingList: "research",
  meetingSendChat: "send_outreach",
  meetingShareMedia: "join_meeting",
  reachDiscover: "research",
  reachInspect: "research",
  reachListRuns: "research",
  reachRunStatus: "research",
  reachStopRun: "research",
};

const RESEARCH = new Set([
  "conversationRead",
  "conversationSearch",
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
  "listPlans",
  "listTasks",
  "listMemoryFiles",
  "readMemoryFile",
  "sandboxFileLink",
  "sandboxList",
  "sandboxListFiles",
  "sandboxPreviewLink",
  "sandboxReadFile",
  "searchMemoryFiles",
  "notifyOwner",
  // Skills, arithmetic, and display tools never change the owner's world.
  "askQuestionnaire",
  "calculate",
  "convertTimeZone",
  "find_skill",
  "findTools",
  "getWeather",
  "list_skills",
  "load_skill",
  "read_skill_resource",
  "renderChart",
  "renderDiagram",
  "showDashboard",
  "showPage",
  "webFetch",
  "webSearch",
  // Internal inspection and catalog lookups.
  "autopilotStatus",
  "COMPOSIO_GET_TOOL_SCHEMAS",
  "COMPOSIO_SEARCH_TOOLS",
  "COMPOSIO_SESSION_STATUS",
  "followupList",
  "forgeCapabilities",
  "forgeResources",
  "forgeTeamTools",
  "meetingAgentList",
  "proactiveSettingsGet",
  "timerList",
  "calendarList",
  "missionList",
  // Forge routed lookups whose names do not match the read-verb regex.
  "answerFromWeb",
  "askAnswerEngine",
  "askChatGPT",
  "askGemini",
  "countPeople",
  "crawlWebsite",
  "enrichCompany",
  "enrichPerson",
  "extractStructuredPage",
  "extractWebPage",
  "mapWebsite",
  "resolvePersonFromEmail",
  "verifyEmail",
  "verifyPhoneNumber",
  "verifyPhoneOwner",
  // Browser inspection. Purchases and page mutations stay gated elsewhere.
  "chusky_actionables",
  "chusky_ax",
  "chusky_cards",
  "chusky_extract",
  "chusky_images",
  "chusky_links",
  "chusky_list_downloads",
  "chusky_list_tabs",
  "chusky_list_traces",
  "chusky_merchants",
  "chusky_page_state",
  "chusky_pay_status",
  "chusky_presets",
  "chusky_proxy_usage",
  "chusky_screenshot",
  "chusky_session_status",
  "chusky_snapshot",
  "chusky_table_rows",
  "chusky_trace_replay_link",
  "chusky_vault_list_logins",
  "chusky_viewer_link",
  "chusky_viewport",
  "chusky_wait",
]);

// Writes the agent makes. The sandbox and the computer are the agent's own machine,
// so their writes and their code run freely. Writes to the owner's memory and plan
// run and are logged.
// The agent's own bookkeeping, and writes to the owner's plan, tasks and memory.
// Reversible, so they run.
const DRAFT = new Set([
  "askSpecialist",
  "createPlan",
  "createTask",
  "delegate",
  "replanSteps",
  "timerSet",
  "updatePlanStep",
  "updateTask",
  "calendarAdd",
  "calendarUpdate",
  "saveMemory",
  "editMemoryFile",
  "writeMemoryFile",
  // Attaches a file to the owner's own chat reply. It is not a send to a third party.
  "sendFile",
  "createPdfDocument",
  "createWordDocument",
  "createSpreadsheet",
]);

// Removing the owner's own records always waits for the owner.
const DELETE = new Set(["calendarCancel", "deleteMemoryFile", "forgetMemory"]);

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
