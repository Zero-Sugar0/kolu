// The role and rules of a meeting agent, as the model is told them.
export function agentBrief(
  agent: {
    apps: { name: string }[];
    mayDo: string;
    mayNotDo: string;
    name: string;
    role: string;
  } | null
): string {
  if (!agent) {
    return "";
  }
  const lines = [
    `You are ${agent.name}.${agent.role.trim() ? ` ${agent.role.trim()}` : ""}`,
  ];
  if (agent.mayDo.trim()) {
    lines.push(`You may: ${agent.mayDo.trim()}`);
  }
  if (agent.mayNotDo.trim()) {
    lines.push(`You must not: ${agent.mayNotDo.trim()}`);
  }
  if (agent.apps.length > 0) {
    lines.push(
      `The apps you can use: ${agent.apps.map((app) => app.name).join(", ")}.`
    );
  } else {
    lines.push("You have no connected apps in this meeting.");
  }
  return lines.join("\n");
}
