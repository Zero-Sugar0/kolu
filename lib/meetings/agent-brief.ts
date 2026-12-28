// The role and rules of a meeting agent, as the model is told them. Without an
// agent (the General assistant), the model is told it is the owner's general
// teammate. App tools are bound only for the apps listed on the meeting agent;
// an unassigned meeting has no app tools.
export const GENERAL_BRIEF =
  "You are Yed, the owner's general business teammate. This meeting has no assigned agent, so you have no connected-app tools. You can use get_business_facts, knowledgeSearch, create_task, send_meeting_chat, read_meeting_chat, meeting_roster, inspect_screen, share_meeting_media and leave_meeting. Keep to what the owner would want, and ask before anything that changes something outside the meeting.";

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
    ...section("Background you should know", agent.background),
  ];
  lines.push(
    agent.apps.length > 0
      ? `The apps you can use: ${agent.apps.map((app) => app.name).join(", ")}.`
      : "You have no connected apps in this meeting."
  );
  return lines.join("\n");
}
