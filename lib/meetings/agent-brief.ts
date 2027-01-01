// The role and rules of a meeting agent, as the model is told them. Without an
// agent (the General assistant), the model is told it is the owner's general
// teammate. App tools are bound only for the apps listed on the meeting agent;
// an unassigned meeting has no app tools.

import { rewriteLookupBackground } from "@/lib/meetings/agent-input";

export const MEETING_BUILTIN_TOOLS =
  "send_meeting_chat, read_meeting_chat, meeting_roster, inspect_screen, share_meeting_media, get_business_facts, knowledgeSearch, knowledgeRead, create_task, listTasks, updateTask, timerSet, timerList, listMemory, listMemoryFiles, searchMemoryFiles, readMemoryFile, writeMemoryFile, editMemoryFile, getTime, dateMath, calculate, notifyOwner (a silent ping to the owner) and leave_meeting";

export const GENERAL_BRIEF = `You are Yed, the owner's general business teammate. This meeting has no assigned agent, so you have no connected-app tools. You can use ${MEETING_BUILTIN_TOOLS}. Keep to what the owner would want. Only payments, deletions, phone calls and meeting joins wait for the owner's approval.`;

type AgentBriefInput = {
  apps: { name: string }[];
  audience: string;
  background: string;
  escalation: string;
  mayDo: string;
  mayNotDo: string;
  name: string;
  role: string;
  tone: string;
};

function section(label: string, text: string): string[] {
  const trimmed = text.trim();
  return trimmed ? [`${label}: ${trimmed}`] : [];
}

export function agentBrief(agent: AgentBriefInput | null): string {
  if (!agent) {
    return GENERAL_BRIEF;
  }
  const lines = [
    `You are ${agent.name}.${agent.role.trim() ? ` ${agent.role.trim()}` : ""}`,
    ...section("Who you talk to", agent.audience),
    ...section("How you sound", agent.tone),
    ...section("You may", agent.mayDo),
    ...section("You must not", agent.mayNotDo),
    ...section("Stop and ask the owner when", agent.escalation),
    ...section(
      "Background you should know",
      rewriteLookupBackground(agent.background)
    ),
  ];
  lines.push(
    `You can use these built-in meeting tools: ${MEETING_BUILTIN_TOOLS}.`
  );
  lines.push(
    agent.apps.length > 0
      ? `The apps you can use: ${agent.apps.map((app) => app.name).join(", ")}. Use every action those apps allow, within the may-do and must-not rules. Reads run now. Sends and bookings follow the owner's approval mode. If a tool says the action is waiting for the owner's approval, say that plainly. Do not say you cannot do it.`
      : "You have no connected apps in this meeting."
  );
  return lines.join("\n");
}
