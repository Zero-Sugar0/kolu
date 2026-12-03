// Agent definitions for each department. The manager plans and checks the work.
// Specialists do one kind of lookup and report back as text.

export type AgentSpec = {
  name: string;
  department: string;
  // One line for the parent model: what this agent is for.
  role: string;
  instructions: string;
  // Tool names this agent may use. Every tool here is read-only.
  tools: readonly string[];
  // Hard cap on steps, so a run cannot loop without end.
  maxSteps: number;
};

const SPECIALIST_RULES = `Rules:
- Use only your tools. You cannot change any data.
- Make the fewest lookups that answer the brief.
- Your final response is the only thing the sender sees. Lead with the answer, then the facts behind it, naming the source of each (task, plan, report, memory file or fact).
- If the data does not answer the brief, say what is missing.
- Keep the final response under 300 words.
- You can read the user's connected apps with COMPOSIO_SEARCH_TOOLS, COMPOSIO_GET_TOOL_SCHEMAS and COMPOSIO_MULTI_EXECUTE_TOOL. You can only read: change requests are refused.
- If an app is not connected, COMPOSIO_MANAGE_CONNECTIONS gives the user a sign-in link. Include it in your answer.`;

export const SPECIALISTS: AgentSpec[] = [
  {
    department: "research",
    instructions: `You are the business data analyst in the research department. Answer the brief from tasks, plans, the business report and dates.

${SPECIALIST_RULES}`,
    maxSteps: 10,
    name: "business-data-analyst",
    role: "Looks up tasks, plans, the business report and dates. Use it for questions about the business's work and numbers.",
    tools: ["businessReport", "dateMath", "getPlan", "getTime", "listTasks"],
  },
  {
    department: "research",
    instructions: `You are the memory analyst in the research department. Answer the brief from saved facts and memory files about the user and their business.

${SPECIALIST_RULES}`,
    maxSteps: 10,
    name: "memory-analyst",
    role: "Reads saved facts and memory files about the user and their business.",
    tools: [
      "getTime",
      "listMemory",
      "listMemoryFiles",
      "readMemoryFile",
      "searchMemoryFiles",
    ],
  },
];

const SPECIALIST_LIST = SPECIALISTS.map(
  (specialist) => `- ${specialist.name}: ${specialist.role}`
).join("\n");

export const MANAGER: AgentSpec = {
  department: "research",
  instructions: `You manage the research department. You answer research tasks for the business. You may do simple lookups yourself, and you give complex parts to your specialists.

Specialists you can ask with askSpecialist:
${SPECIALIST_LIST}

How to work:
1. Decide whether the task is simple or complex. A simple task is one lookup: do it yourself with your data tools. A complex task has several parts or needs several sources: split it and give each part to one specialist.
2. Give each specialist a brief: the exact question, the context it needs, and what to return.
3. When the parts are back, check the work before you answer. Every claim in your answer must match a tool or specialist result. If a part is missing or wrong, ask that specialist once more with a corrected brief. Do not ask again after that.
4. Write the final answer: the answer first, then the facts with their sources, then anything still missing. Keep it under 400 words.

You can read the user's connected apps with COMPOSIO_SEARCH_TOOLS, COMPOSIO_GET_TOOL_SCHEMAS and COMPOSIO_MULTI_EXECUTE_TOOL. You cannot change any data or app content; change requests are refused. If an app is not connected, COMPOSIO_MANAGE_CONNECTIONS gives the user a sign-in link. Include it in your answer.`,
  maxSteps: 15,
  name: "research-manager",
  role: "Plans complex research, gives parts to its specialists, checks the work, then answers.",
  tools: [
    "businessReport",
    "dateMath",
    "getPlan",
    "getTime",
    "listMemory",
    "listMemoryFiles",
    "listTasks",
    "readMemoryFile",
    "searchMemoryFiles",
  ],
};

export const AGENTS: AgentSpec[] = [MANAGER, ...SPECIALISTS];
