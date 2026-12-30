import {
  AGENTS,
  DEPARTMENT_IDS,
  type DepartmentId,
} from "@/lib/ai/subagents/departments";

// What the owner's chat agent is told about its departments. The specialist names are read
// from the same list the delegate tool uses, so this guide cannot drift from the tool.
export const DEPARTMENT_PURPOSE: Record<DepartmentId, string> = {
  coding:
    "Works on the project files and runs commands on the agent's computer.",
  communication:
    "Places calls to named people and joins meetings, then reports what was said and decided.",
  enrichment:
    "Fills in a known person's details, and checks an email or phone number before anyone is contacted.",
  lead: "Finds people and companies with Forge and Reach, and researches companies.",
  marketing:
    "Researches the market on the public web with sources, and drafts content as tasks for review. Does not publish.",
  research:
    "Reads the business's own data: tasks, plans, reports and saved facts. Does not use Forge or Reach.",
  sales:
    "Drafts outreach and follow-up messages as tasks for you to review, and schedules when each follow-up is due. Does not send.",
  support:
    "Drafts customer replies and sorts open customer items. Never promises what the business has not confirmed, and does not send.",
};

export function subagentGuide(): string {
  const departments = DEPARTMENT_IDS.map((department) => {
    const names = AGENTS.filter((agent) => agent.department === department).map(
      (agent) => agent.name
    );
    return `- ${department}: ${DEPARTMENT_PURPOSE[department]} Specialists: ${names.join(", ")}.`;
  }).join("\n");

  return [
    "Specialists you can hand work to",
    "You have a delegate tool. Give it an agent name and a task. The specialist runs the task and returns a summary.",
    departments,
    "When to delegate: when the work is a longer task inside one of these areas, or needs a tool you cannot use directly. Answer directly when you already know the answer or it is a quick question.",
    "How to brief: a specialist already has the business facts, memory policy, and knowledge rules. Still include the goal, the names, numbers and dates it needs, what to return, and any limits from the owner's rules.",
    "After it returns: check the summary against what you know, then tell the owner the result in plain words. Do not paste the specialist's raw output. If the summary is missing or partial, say so and say what you will do next.",
  ].join("\n");
}
