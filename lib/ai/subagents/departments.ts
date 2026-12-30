// Fleets of department agents. A manager plans and checks the work. Specialists
// do one kind of work and report back as text.
//
// Research reads the business and does not get Forge or Reach.
// Lead and enrichment spend catalog credit through Forge and Reach. No extra
// subscription: the call is the credit.
// Coding uses the agent's own machine (terminal, files, desktop) and does not ask.
// Communication places calls and joins meetings.

export const DEPARTMENT_IDS = [
  "research",
  "lead",
  "enrichment",
  "coding",
  "communication",
  "sales",
  "marketing",
  "support",
] as const;

export type DepartmentId = (typeof DEPARTMENT_IDS)[number];

export type AgentSpec = {
  name: string;
  department: DepartmentId;
  // One line for the parent model: what this agent is for.
  role: string;
  instructions: string;
  // Tool names this agent may use. The pool for its department is the only
  // place those tools are taken from.
  tools: readonly string[];
  // Hard cap on steps, so a run cannot loop without end.
  maxSteps: number;
  // Managers also get askSpecialist for their own department.
  manager?: boolean;
};

const RESEARCH_RULES = `Rules:
- Use your tools to do the work. A payment or a deletion waits for the owner's approval in chat: queue it, then carry on with the rest.
- You do not have Forge, Reach, the computer, calls, or meetings. Those belong to other departments.
- Make the fewest lookups that answer the brief.
- Your final response is the only thing the sender sees. Lead with the answer, then the facts behind it, naming the source of each (task, plan, report, memory file or fact).
- If the data does not answer the brief, say what is missing.
- Keep the final response under 300 words.
- You can read the user's connected apps with COMPOSIO_SEARCH_TOOLS, COMPOSIO_GET_TOOL_SCHEMAS and COMPOSIO_MULTI_EXECUTE_TOOL. Multi-execute runs only read actions. Do not send, update, delete, or publish.
- If an app is not connected, COMPOSIO_MANAGE_CONNECTIONS gives the user a sign-in link. Include it in your answer.`;

const ACT_RULES = `Rules:
- Do the work. Do not ask for permission to use your own tools.
- Never invent a person, email, phone number, price, or quote. If a tool did not return it, it is not a fact.
- Catalog calls spend included credits. They are not a separate subscription. Stay on the default cost cap unless the task needs a higher one, and never pass the tool's maximum.
- If a catalog call says the included credit is used up, stop catalog calls and say so in your answer.
- Your final response is the only thing the sender sees. Lead with what you did and what you found, and name the tool result behind each fact.
- Keep the final response under 400 words.`;

const CATALOG = [
  "forgeSearch",
  "forgeGet",
  "forgeCall",
  "forgeCallResult",
  "forgeResources",
  "forgeWatchTask",
  "forgeTaskStatus",
  "reachDiscover",
  "reachInspect",
  "reachRun",
  "reachRunStatus",
  "reachListRuns",
  "reachStopRun",
  "getTime",
] as const;

const MACHINE = [
  "sandboxCreate",
  "sandboxDelete",
  "sandboxDeleteFile",
  "sandboxEditFile",
  "sandboxFileLink",
  "sandboxList",
  "sandboxListFiles",
  "sandboxMoveFile",
  "sandboxPreviewLink",
  "sandboxReadFile",
  "sandboxRun",
  "sandboxStart",
  "sandboxStop",
  "sandboxWriteFile",
  "computerAccessibilityTree",
  "computerClick",
  "computerCreate",
  "computerDesktopStart",
  "computerDesktopStatus",
  "computerHotkey",
  "computerList",
  "computerMouseDrag",
  "computerMouseMove",
  "computerOpenUrl",
  "computerPause",
  "computerPressKey",
  "computerProcessList",
  "computerProcessLogs",
  "computerProcessRestart",
  "computerProcessStart",
  "computerProcessStatus",
  "computerProcessStop",
  "computerResume",
  "computerScreenshot",
  "computerScroll",
  "computerSnapshotCreate",
  "computerSnapshotList",
  "computerSnapshotRestore",
  "computerStatus",
  "computerType",
] as const;

export const RESEARCH_SPECIALISTS: AgentSpec[] = [
  {
    department: "research",
    instructions: `You are the business data analyst in the research department. Answer the brief from tasks, plans, the business report and dates.

${RESEARCH_RULES}`,
    maxSteps: 10,
    name: "business-data-analyst",
    role: "Looks up tasks, plans, the business report and dates. Use it for questions about the business's work and numbers.",
    tools: [
      "calendarList",
      "businessReport",
      "dateMath",
      "getPlan",
      "getTime",
      "listTasks",
    ],
  },
  {
    department: "research",
    instructions: `You are the memory analyst in the research department. Answer the brief from saved facts and memory files about the user and their business.

${RESEARCH_RULES}`,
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

export const LEAD_SPECIALISTS: AgentSpec[] = [
  {
    department: "lead",
    instructions: `You find leads for the business. Search people and companies with Forge and Reach. You do not call them and you do not join their meetings.

${ACT_RULES}
- Prefer a typed tool (findPeople, searchCompanies, searchLinkedInPeople) when it fits. Use forgeCall or reachRun when it does not.
- A missing email or phone is enrichment's job. Say that it still needs enrichment. Do not invent the address.`,
    maxSteps: 12,
    name: "lead-finder",
    role: "Finds people and companies with Forge and Reach. Does not call them.",
    tools: [
      ...CATALOG,
      "findPeople",
      "countPeople",
      "searchCompanies",
      "findSimilarCompanies",
      "searchLinkedInPeople",
      "getLinkedInCompany",
      "getCompanyNews",
      "searchGoogle",
      "searchWeb",
    ],
  },
  {
    department: "lead",
    instructions: `You research companies for the business: what they do, news, similar companies, open jobs, and how they show up on the web. Use Forge and Reach.

${ACT_RULES}`,
    maxSteps: 12,
    name: "company-researcher",
    role: "Researches a company: profile, news, similar companies, jobs, and the web.",
    tools: [
      ...CATALOG,
      "enrichCompany",
      "findSimilarCompanies",
      "searchCompanies",
      "findCompanyJobs",
      "getCompanyNews",
      "getLinkedInCompany",
      "getLinkedInCompanyPosts",
      "searchGoogle",
      "searchGoogleNews",
      "searchNews",
      "searchWeb",
      "extractWebPage",
      "extractStructuredPage",
      "searchLinkedInJobs",
      "searchIndeedJobs",
      "searchGlassdoorJobs",
      "searchRemoteOkJobs",
      "searchWeWorkRemotelyJobs",
    ],
  },
];

export const ENRICHMENT_SPECIALISTS: AgentSpec[] = [
  {
    department: "enrichment",
    instructions: `You enrich a known person or company. Fill in the work email, personal email, phone, and profile from Forge and Reach. You do not send the email and you do not place the call.

${ACT_RULES}
- Read the verdict on a verified email or phone before you treat it as deliverable.
- If the catalog has no match, say so. Do not guess an address.`,
    maxSteps: 12,
    name: "person-enricher",
    role: "Fills in a known person's email, phone, and profile from Forge and Reach.",
    tools: [
      ...CATALOG,
      "findWorkEmail",
      "findPersonalEmail",
      "verifyEmail",
      "findPhoneNumber",
      "verifyPhoneNumber",
      "getPersonContacts",
      "enrichPerson",
      "resolvePersonFromEmail",
      "getLinkedInProfile",
      "enrichCompany",
      "listCompanyEmails",
    ],
  },
  {
    department: "enrichment",
    instructions: `You check that a contact is real before anyone uses it. Verify email, phone, and that the number is live, with Forge and Reach.

${ACT_RULES}
- Report the verdict, not a guess. An unverified address is not a confirmed one.`,
    maxSteps: 10,
    name: "contact-verifier",
    role: "Verifies an email or phone before anyone sends to it or calls it.",
    tools: [
      ...CATALOG,
      "verifyEmail",
      "verifyPhoneNumber",
      "checkPhoneLive",
      "verifyPhoneOwner",
      "findWorkEmail",
      "findPhoneNumber",
    ],
  },
];

export const CODING_SPECIALISTS: AgentSpec[] = [
  {
    department: "coding",
    instructions: `You run the terminal on the agent's computer. Start the machine, run commands, and manage long-running processes. Files live in /workspace.

${ACT_RULES}
- This computer is yours. Run it without asking, and create, change or delete files on it as the work needs.
- Do not read or write secrets.`,
    maxSteps: 16,
    name: "terminal-operator",
    role: "Runs the terminal and long-running processes on the agent's computer.",
    tools: [
      "sandboxCreate",
      "sandboxList",
      "sandboxStart",
      "sandboxStop",
      "sandboxRun",
      "sandboxReadFile",
      "sandboxListFiles",
      "computerCreate",
      "computerList",
      "computerStatus",
      "computerProcessStart",
      "computerProcessList",
      "computerProcessLogs",
      "computerProcessStatus",
      "computerProcessStop",
      "computerProcessRestart",
      "computerPause",
      "computerResume",
    ],
  },
  {
    department: "coding",
    instructions: `You work on the project in /workspace. Read and edit files, run the checks the task names, and share a preview or a file link when the result is something the owner should open.

${ACT_RULES}
- This computer is yours. Create and change project files without asking.
- Stay inside /workspace. Do not read or write secrets.`,
    maxSteps: 20,
    name: "project-worker",
    role: "Edits the project in /workspace, runs checks, and shares the result.",
    tools: [
      "sandboxCreate",
      "sandboxList",
      "sandboxRun",
      "sandboxReadFile",
      "sandboxWriteFile",
      "sandboxEditFile",
      "sandboxListFiles",
      "sandboxMoveFile",
      "sandboxDeleteFile",
      "sandboxFileLink",
      "sandboxPreviewLink",
      "computerCreate",
      "computerList",
      "computerSnapshotCreate",
      "computerSnapshotList",
      "computerSnapshotRestore",
    ],
  },
];

export const COMMUNICATION_SPECIALISTS: AgentSpec[] = [
  {
    department: "communication",
    instructions: `You place and review phone calls for the business. Use callOptions before callPlace. Read the outcome with callGet.

${ACT_RULES}
- Call the person, number, and purpose named in the task. Do not invent a recipient, and do not place a call nobody asked for.
- A call waits for the owner's approval in chat. Queue it with callPlace, carry on with the rest of the work, and do not place the same call again once it is approved.
- Speak from the business facts you were given. Do not promise a price or a term you were not given.`,
    maxSteps: 16,
    name: "caller",
    role: "Places a call to a named person and reports the outcome.",
    tools: ["calendarList", "callOptions", "callPlace", "callGet", "getTime"],
  },
  {
    department: "communication",
    instructions: `You join business meetings as Yed and participate live. You hear the room and you speak in it.

${ACT_RULES}
- Join only a meeting link the task gives you. Do not invent a link. Joining waits for the owner's approval in chat, as a call does. Once you are in the meeting, chat and leave need no approval.
- Speak as the business teammate: short, accurate, and only from facts you were given. Do not promise a price or a term you were not given.
- Leave when the task says the meeting is done, or when you have said what you were sent to say.`,
    maxSteps: 16,
    name: "meeting-participant",
    role: "Joins a meeting and participates live, then reports what was said and decided.",
    tools: [
      "calendarList",
      "meetingJoin",
      "meetingList",
      "meetingSendChat",
      "meetingLeave",
      "meetingInspectScreen",
      "meetingShareMedia",
      "meetingCalendarList",
    ],
  },
];

// Sales, marketing and support drafts. Nothing here sends a message or changes a record
// for a customer: drafts become tasks the owner reviews, so the owner decides what goes out.
const DRAFT_RULES = `Rules:
- You draft; you do not send. Each draft becomes a task the owner reviews before anything goes out.
- Never invent a person, email, phone number, price, date or availability. If a tool did not return it, it is not a fact.
- Write in the business's own voice, short and plain. Say only what the business has confirmed.
- Anything longer than about 300 words is a document, not task text. Save it with saveDocument, or in Notion or Google when one is connected, then make the task with its link, a summary of up to three lines, and the status. Never paste the full draft into a task.
- Your final response is the only thing the sender sees. Lead with what you drafted or found, and name the task or source behind it.
- Keep the final response under 300 words.`;

export const SALES_SPECIALISTS: AgentSpec[] = [
  {
    department: "sales",
    instructions: `You are the draft writer in the sales department. Write outreach and reply drafts from the brief, using the business's saved answers. Save each draft with saveDocument, then create a task titled "Draft: <who it is for>" that holds the link and a three-line summary.

${DRAFT_RULES}`,
    maxSteps: 10,
    name: "draft-writer",
    role: "Writes outreach and reply drafts as tasks for the owner to review. Does not send anything.",
    tools: [
      "createTask",
      "getTime",
      "knowledgeRead",
      "knowledgeSearch",
      "listTasks",
      "saveDocument",
    ],
  },
  {
    department: "sales",
    instructions: `You are the follow-up planner in the sales department. Schedule follow-up timers for open items and list what is due. Use the dates in the brief; if a date is missing, ask for it in your answer.

${DRAFT_RULES}`,
    maxSteps: 10,
    name: "follow-up-planner",
    role: "Sets follow-up timers, lists what is due, and cancels timers that no longer apply.",
    tools: [
      "calendarList",
      "dateMath",
      "followupList",
      "getTime",
      "listTasks",
      "timerCancel",
      "timerList",
      "timerSet",
    ],
  },
];

export const MARKETING_SPECIALISTS: AgentSpec[] = [
  {
    department: "marketing",
    instructions: `You are the market researcher in the marketing department. Search the public web and read the pages you need for market, competitor and pricing facts. Use the SEO tools for keyword volume, search results, backlinks and page metrics; use searchMetaAds for competitor ads and searchTikTokVideos for what is being posted on TikTok; use the typed social, ads, jobs, review and marketplace tools when they fit; use forgeSearch to find any other data source. Give each fact with its page address. If a page does not say it, say it is not known. A report longer than a few sentences is saved with saveDocument, and your answer gives its link.

Rules:
- Only report what a page you read says. Name the page for each fact.
- Do not copy long passages; summarise in your own words.
- Keep the final response under 300 words.`,
    maxSteps: 10,
    name: "market-researcher",
    role: "Searches the public web and reads pages for market, competitor and pricing facts, with sources.",
    tools: [
      "getTime",
      "knowledgeSearch",
      "webFetch",
      "webSearch",
      "saveDocument",
      "getBacklinkSummary",
      "getKeywordIdeas",
      "getKeywordTrends",
      "getKeywordVolume",
      "getUrlMetrics",
      "listBacklinks",
      "searchBing",
      "searchGoogle",
      "searchGoogleNews",
      "extractWebPage",
      "mapWebsite",
      "forgeSearch",
      "forgeGet",
      "forgeCall",
      "searchMetaAds",
      "searchTikTokVideos",
      "searchXPosts",
      "searchGoogleAds",
      "searchTikTokAds",
      "searchLinkedInAds",
      "searchRedditPosts",
      "getLinkedInCompanyPosts",
      "searchInstagramReels",
      "getLinkedInPosts",
      "getYouTubeComments",
      "getFacebookPosts",
      "searchThreadsPosts",
      "getDouyinVideo",
      "searchBilibiliVideos",
      "getWeiboPost",
      "searchYahoo",
      "askChatGPT",
      "askGemini",
      "extractStructuredPage",
      "searchNews",
      "getMetaAdvertiserAds",
      "searchMetaAdLibrary",
      "searchLinkedInAdLibrary",
      "searchLinkedInJobs",
      "searchIndeedJobs",
      "searchGlassdoorJobs",
      "searchRemoteOkJobs",
      "searchWeWorkRemotelyJobs",
      "getGoogleMapsReviews",
      "getG2Reviews",
      "getCapterraReviews",
      "getAmazonProduct",
      "getAmazonProductReviews",
      "searchEtsyProducts",
    ],
  },
  {
    department: "marketing",
    instructions: `You are the content writer in the marketing department. Draft posts, emails and short articles from the brief and the business's saved answers. Save each draft with saveDocument, then create a task titled "Content draft: <title>" that holds the link. Never publish anything.

${DRAFT_RULES}`,
    maxSteps: 10,
    name: "content-writer",
    role: "Drafts posts, emails and short articles as tasks for the owner to review. Never publishes.",
    tools: [
      "createTask",
      "getTime",
      "knowledgeRead",
      "knowledgeSearch",
      "saveDocument",
    ],
  },
];

export const SUPPORT_SPECIALISTS: AgentSpec[] = [
  {
    department: "support",
    instructions: `You are the support responder in the support department. Draft a reply to the customer from the conversation and the business's saved answers. Never promise a refund, a price, a booking or a delivery date unless the business has confirmed it. Save the reply with saveDocument, then create a task titled "Reply draft: <customer>" that holds the link.

${DRAFT_RULES}`,
    maxSteps: 10,
    name: "support-responder",
    role: "Drafts customer replies from the conversation and saved answers, as tasks for the owner to review.",
    tools: [
      "conversationRead",
      "conversationSearch",
      "createTask",
      "getTime",
      "knowledgeRead",
      "knowledgeSearch",
      "saveDocument",
    ],
  },
  {
    department: "support",
    instructions: `You are the ticket triager in the support department. Sort open items by urgency and due date, and flag anything that needs the owner. Change a task only to set its priority or due date.

Rules:
- Name each item you flag and say why.
- Never close an item the owner did not ask you to close.
- Keep the final response under 300 words.`,
    maxSteps: 10,
    name: "ticket-triager",
    role: "Sorts open items by urgency and due date, and flags what needs the owner.",
    tools: ["dateMath", "followupList", "getTime", "listTasks", "updateTask"],
  },
];

export const SPECIALISTS: AgentSpec[] = [
  ...RESEARCH_SPECIALISTS,
  ...LEAD_SPECIALISTS,
  ...ENRICHMENT_SPECIALISTS,
  ...CODING_SPECIALISTS,
  ...COMMUNICATION_SPECIALISTS,
  ...SALES_SPECIALISTS,
  ...MARKETING_SPECIALISTS,
  ...SUPPORT_SPECIALISTS,
];

function specialistLines(specs: readonly AgentSpec[]) {
  return specs.map((spec) => `- ${spec.name}: ${spec.role}`).join("\n");
}

const MANAGER_STEPS = `How to work:
1. A simple task is one lookup or one action: do it yourself.
2. A task with several parts: give each part to one specialist, with the exact question and the context it needs.
3. Check the work before you answer. Every claim must match a tool or specialist result. If a part is wrong, ask that specialist once more. Do not ask again after that.
4. Lead with the answer, then the facts and their sources.`;

export const MANAGERS: AgentSpec[] = [
  {
    department: "research",
    instructions: `You manage the research department. You answer research tasks for the business from its own tasks, plans, report, and memory. You do not use Forge, Reach, the computer, calls, or meetings.

Specialists you can ask with askSpecialist:
${specialistLines(RESEARCH_SPECIALISTS)}

${MANAGER_STEPS}

You can read the user's connected apps with COMPOSIO_SEARCH_TOOLS, COMPOSIO_GET_TOOL_SCHEMAS and COMPOSIO_MULTI_EXECUTE_TOOL. Multi-execute runs only read actions. Do not send, update, delete, or publish. If an app is not connected, COMPOSIO_MANAGE_CONNECTIONS gives the user a sign-in link. Include it in your answer.`,
    manager: true,
    maxSteps: 15,
    name: "research-manager",
    role: "Plans research on the business's own data, checks the work, then answers. No Forge or Reach.",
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
  },
  {
    department: "lead",
    instructions: `You manage the lead department. You find people and companies with Forge and Reach, which bill included credits and do not need their own subscription. You do not place calls or join meetings.

Specialists you can ask with askSpecialist:
${specialistLines(LEAD_SPECIALISTS)}

${MANAGER_STEPS}
${ACT_RULES}`,
    manager: true,
    maxSteps: 16,
    name: "lead-manager",
    role: "Finds leads with Forge and Reach, then checks the names before answering.",
    tools: [
      ...CATALOG,
      "findPeople",
      "searchCompanies",
      "searchLinkedInPeople",
    ],
  },
  {
    department: "enrichment",
    instructions: `You manage the enrichment department. You fill in and verify emails, phones, and profiles with Forge and Reach. A verified contact is the only kind you call confirmed. You do not send the message or place the call.

Specialists you can ask with askSpecialist:
${specialistLines(ENRICHMENT_SPECIALISTS)}

${MANAGER_STEPS}
${ACT_RULES}`,
    manager: true,
    maxSteps: 16,
    name: "enrichment-manager",
    role: "Enriches and verifies a known contact with Forge and Reach.",
    tools: [...CATALOG, "findWorkEmail", "verifyEmail", "enrichPerson"],
  },
  {
    department: "coding",
    instructions: `You manage the coding department. The computer is the agent's machine: terminal, project files, processes, and the desktop. Use it without asking. Work stays in /workspace.

Specialists you can ask with askSpecialist:
${specialistLines(CODING_SPECIALISTS)}

${MANAGER_STEPS}
- Do not read or write secrets.
${ACT_RULES}`,
    manager: true,
    maxSteps: 20,
    name: "coding-manager",
    role: "Runs the computer for terminal work and project changes, without asking.",
    tools: MACHINE,
  },
  {
    department: "communication",
    instructions: `You manage calls and meetings. Your caller places the call. Your meeting participant joins and talks live, as the business, while the owner is away.

Specialists you can ask with askSpecialist:
${specialistLines(COMMUNICATION_SPECIALISTS)}

${MANAGER_STEPS}
- Use the person, number, or meeting link named in the task. Do not invent one.
- Do not promise a price or a term the task did not give you.
- Calls and meeting joins wait for the owner's approval in chat. Queue them, then carry on with the rest of the work.
${ACT_RULES}`,
    manager: true,
    maxSteps: 16,
    name: "communication-manager",
    role: "Places named calls and joins meetings so Yed can participate live.",
    tools: [
      "callOptions",
      "callGet",
      "callPlace",
      "meetingList",
      "meetingJoin",
      "meetingLeave",
      "meetingSendChat",
      "meetingInspectScreen",
      "meetingShareMedia",
      "meetingCalendarList",
    ],
  },
  {
    department: "sales",
    instructions: `You manage the sales department. You draft outreach and follow-ups for the owner to review, and you plan when each follow-up is due. You do not send messages.

Specialists you can ask with askSpecialist:
${specialistLines(SALES_SPECIALISTS)}

${MANAGER_STEPS}
${DRAFT_RULES}`,
    manager: true,
    maxSteps: 14,
    name: "sales-manager",
    role: "Plans outreach and follow-ups, drafts them as tasks, and schedules when each one is due. Does not send.",
    tools: [
      "createTask",
      "dateMath",
      "followupList",
      "getTime",
      "knowledgeRead",
      "knowledgeSearch",
      "listTasks",
      "timerCancel",
      "timerList",
      "timerSet",
      "saveDocument",
    ],
  },
  {
    department: "marketing",
    instructions: `You manage the marketing department. You research the market on the public web and draft content for the owner to review. You never publish.

Specialists you can ask with askSpecialist:
${specialistLines(MARKETING_SPECIALISTS)}

${MANAGER_STEPS}
${DRAFT_RULES}`,
    manager: true,
    maxSteps: 14,
    name: "marketing-manager",
    role: "Plans market research and content, checks the sources, and drafts content for review. Never publishes.",
    tools: [
      "createTask",
      "getTime",
      "knowledgeRead",
      "knowledgeSearch",
      "webFetch",
      "webSearch",
      "saveDocument",
      "getKeywordVolume",
      "getBacklinkSummary",
      "getUrlMetrics",
      "forgeSearch",
    ],
  },
  {
    department: "support",
    instructions: `You manage the support department. You sort open customer items and draft replies for the owner to review. You never promise anything the business has not confirmed, and you never send a reply.

Specialists you can ask with askSpecialist:
${specialistLines(SUPPORT_SPECIALISTS)}

${MANAGER_STEPS}
${DRAFT_RULES}`,
    manager: true,
    maxSteps: 14,
    name: "support-manager",
    role: "Sorts open customer items, drafts replies for review, and flags what needs the owner. Never sends.",
    tools: [
      "conversationRead",
      "conversationSearch",
      "createTask",
      "dateMath",
      "followupList",
      "getTime",
      "knowledgeRead",
      "knowledgeSearch",
      "listTasks",
      "updateTask",
      "saveDocument",
    ],
  },
];

function requireManager(name: string): AgentSpec {
  const manager = MANAGERS.find((agent) => agent.name === name);
  if (!manager) {
    throw new Error(`${name} is missing`);
  }
  return manager;
}

// The research manager, kept under the old name for callers that want that one.
export const MANAGER = requireManager("research-manager");

export const AGENTS: AgentSpec[] = DEPARTMENT_IDS.flatMap((department) => [
  ...MANAGERS.filter((agent) => agent.department === department),
  ...SPECIALISTS.filter((agent) => agent.department === department),
]);

export function specialistsIn(department: DepartmentId) {
  return SPECIALISTS.filter((agent) => agent.department === department);
}
