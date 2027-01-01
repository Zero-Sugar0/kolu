import { type ModelMessage, type ToolSet, tool } from "ai";
import { z } from "zod";

// Every tool is registered. The system prompt lists a real hint for each one, so
// the catalog is not hidden. findTools loads the full parameters. One call can
// load a large set, and the load stays in effect for the rest of the chat
// because it is read back from earlier findTools results.

// Tools the model can always call without loading them first.
export const ALWAYS_ON_TOOLS = [
  "findTools",
  "getTime",
  "readMemoryFile",
  "searchMemoryFiles",
  "writeMemoryFile",
  "editMemoryFile",
  "createDocument",
  "editDocument",
  "updateDocument",
  "requestSuggestions",
  // Asks the owner a short questionnaire. It must be callable without loading it first; otherwise the model
  // says it has no such tool.
  "askQuestionnaire",
  "getWeather",
  "sandboxCreate",
  "sandboxList",
  "sandboxRun",
  "sandboxReadFile",
  "sandboxWriteFile",
  "sandboxListFiles",
  // The system prompt tells the model to share these links, so the model calls
  // them without loading them first. Keeping them on avoids a NoSuchToolError.
  // Sub-agents. The model can call this without loading it first.
  "delegate",
  "sandboxFileLink",
  "sandboxPreviewLink",
  // Task tools. The owner and every department ask for these, so the model must be able to call
  // them without loading them first. Otherwise it says the tool does not exist.
  "createTask",
  "listTasks",
  "updateTask",
  "listPlans",
  "getPlan",
  "saveMemory",
  "listMemory",
  "knowledgeSearch",
  "dateMath",
  // The chat prompt names these as immediately callable. They must be on
  // without findTools, or the model reports that the tool is missing.
  "webSearch",
  "webFetch",
  "calendarList",
  "createPlan",
  "timerSet",
  // Skills: the model finds and loads a skill before it can read its steps.
  "find_skill",
  "list_skills",
  "load_skill",
  "read_skill_resource",
  "calculate",
  // Checked before a promise that needs an optional ability, and for dates the owner gave.
  "resolveDateTime",
  "availableCapabilities",
] as const;

// Composio's meta-tools (search, connections, execution) back the Apps flow,
// so they stay on for every step.
export function isAlwaysOn(name: string) {
  return (
    (ALWAYS_ON_TOOLS as readonly string[]).includes(name) ||
    name.startsWith("COMPOSIO_")
  );
}

// Keyword searches load at most this many tools. Exact names always all load.
export const MAX_MATCHES = 12;
export const MAX_LISTED_MORE = 30;
// A hint is the name plus one short sentence. The full description and parameters
// load with findTools, so the standing prompt stays small for every tool.
const MAX_HINT_LENGTH = 120;

export function toolHint(description: string | undefined) {
  const sentences = (description ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=\.)\s+/)
    .slice(0, 1)
    .join(" ");
  return sentences.length > MAX_HINT_LENGTH
    ? `${sentences.slice(0, MAX_HINT_LENGTH - 1)}…`
    : sentences;
}

// Names of tools whose full schema the model has loaded with findTools. Reads
// the tool results already in the conversation, so loads survive later steps
// and later turns.
export function loadedToolNames(messages: ModelMessage[]): string[] {
  const names: string[] = [];
  for (const message of messages) {
    if (message.role !== "tool" || !Array.isArray(message.content)) {
      continue;
    }
    for (const part of message.content) {
      if (part.type !== "tool-result" || part.toolName !== "findTools") {
        continue;
      }
      const output = part.output as { value?: unknown } | undefined;
      const value = (output?.value ?? output) as
        | { loaded?: unknown }
        | undefined;
      if (Array.isArray(value?.loaded)) {
        for (const name of value.loaded) {
          if (typeof name === "string") {
            names.push(name);
          }
        }
      }
    }
  }
  return names;
}

// The model gateway refuses a request with more than 128 tools. The active list stays
// under that. Always-on tools are never dropped. Loaded tools are kept most recent first,
// so a tool the model has just loaded is always available for its next step.
export const GATEWAY_TOOL_LIMIT = 120;

// Loads and calls, in the order they happened, most recent first. A tool the model
// called recently stays active, even if it was loaded before a newer load. Before this,
// the cap kept only the newest loads, so a tool used a few steps earlier was dropped and
// the next call to it failed.
export function recentToolNames(messages: ModelMessage[]): string[] {
  const events: string[] = [];
  for (const message of messages) {
    if (!Array.isArray(message.content)) {
      continue;
    }
    if (message.role === "assistant") {
      for (const part of message.content) {
        if (part.type === "tool-call") {
          events.push(part.toolName);
        }
      }
    } else if (message.role === "tool") {
      for (const part of message.content) {
        if (part.type !== "tool-result" || part.toolName !== "findTools") {
          continue;
        }
        const output = part.output as { value?: unknown } | undefined;
        const value = (output?.value ?? output) as
          | { loaded?: unknown }
          | undefined;
        if (Array.isArray(value?.loaded)) {
          for (const name of value.loaded) {
            if (typeof name === "string") {
              events.push(name);
            }
          }
        }
      }
    }
  }
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const name of events.reverse()) {
    if (!seen.has(name)) {
      seen.add(name);
      ordered.push(name);
    }
  }
  return ordered;
}

export function activeToolNames(tools: ToolSet, messages: ModelMessage[]) {
  const always = Object.keys(tools).filter((name) => isAlwaysOn(name));
  const budget = Math.max(0, GATEWAY_TOOL_LIMIT - always.length);
  const loaded: string[] = [];
  for (const name of recentToolNames(messages)) {
    if (name in tools && !isAlwaysOn(name) && !loaded.includes(name)) {
      loaded.push(name);
    }
  }
  return [...always, ...loaded.slice(0, budget)];
}

// Per-step tool selection for streamText and generateText.
export function poolPrepareStep(tools: ToolSet) {
  return ({ messages }: { messages: ModelMessage[] }) => ({
    activeTools: activeToolNames(tools, messages),
  });
}

// One line per tool the model has not loaded yet, for the system prompt.
export function toolHintsPrompt(tools: ToolSet) {
  const lines = Object.entries(tools)
    .filter(([name]) => !isAlwaysOn(name))
    .map(([name, definition]) => {
      const { description } = definition as { description?: string };
      return `- ${name}: ${toolHint(description)}`;
    });
  return lines.join("\n");
}

// Words people use for a tool family whose names do not say what they do. The
// browser tools are named chusky_*, so "browser" and "website" must find them.
const SEARCH_ALIASES: Array<{
  matches: (name: string) => boolean;
  terms: string[];
}> = [
  {
    matches: (name) => name.startsWith("chusky_"),
    terms: [
      "browser",
      "browse",
      "web",
      "website",
      "webpage",
      "page",
      "site",
      "url",
      "open",
      "tab",
      "navigate",
      "click",
      "type",
      "scroll",
      "screenshot",
      "login",
      "sign-in",
      "purchase",
      "shop",
      "buy",
      "back",
      "forward",
      "refresh",
      "reload",
      "drag",
      "keyboard",
      "press",
      "links",
      "images",
      "table",
      "storage",
      "cookies",
    ],
  },
  {
    matches: (name) => name.startsWith("forge") || isForgeRouted(name),
    terms: [
      "forge",
      "catalog",
      "lead",
      "enrich",
      "enrichment",
      "credits",
      "local",
      "places",
      "maps",
      "rating",
      "reviews",
      "business",
      "seo",
      "backlinks",
      "keywords",
      "company",
      "jobs",
      "hiring",
      "contacts",
      "social",
      "tiktok",
      "instagram",
      "youtube",
      "video",
      "image",
      "voice",
      "music",
      "generate",
    ],
  },
  {
    matches: (name) => name.startsWith("reach"),
    terms: ["reach", "catalog", "endpoint", "enrich", "enrichment", "credits"],
  },
  {
    matches: (name) => name.startsWith("meeting"),
    terms: ["meeting", "meetings", "communication", "join"],
  },
  {
    matches: (name) => name.startsWith("call"),
    terms: ["call", "calls", "phone", "voice", "communication"],
  },
  {
    matches: (name) =>
      name.startsWith("sandbox") || name.startsWith("computer"),
    terms: [
      "terminal",
      "coding",
      "code",
      "computer",
      "machine",
      "project",
      "sandbox",
      "file",
    ],
  },
];

// Typed Forge tools are not named forge*. Keep them findable with the catalog.
function isForgeRouted(name: string) {
  return /^(findWorkEmail|findPersonalEmail|verifyEmail|findPhoneNumber|verifyPhoneNumber|checkPhoneLive|verifyPhoneOwner|getPersonContacts|enrichPerson|resolvePersonFromEmail|findPeople|countPeople|enrichCompany|findSimilarCompanies|searchCompanies|listCompanyEmails|findCompanyJobs|getCompanyNews|getKeyword|searchGoogle|searchBing|searchWeb|extractWebPage|mapWebsite|crawlWebsite|getBacklink|listBacklinks|getUrlMetrics|answerFromWeb|askAnswerEngine|getTikTok|getInstagram|getYouTube|getSubreddit|getLinkedIn|searchLinkedIn)/.test(
    name
  );
}

// Splits a tool name into lowercase words: "chusky_page_state" and
// "createTask" become ["chusky", "page", "state"] and ["create", "task"].
function nameWords(name: string) {
  return name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .map((word) => word.toLowerCase())
    .filter(Boolean);
}

function wordsOf(text: string) {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9-]+/)
      .filter(Boolean)
  );
}

// Scores one tool against the query terms. A term that is a whole word of the
// tool's name counts most, then a part of the name, then the description and
// aliases.
function scoreTool(name: string, description: string, terms: string[]) {
  const words = nameWords(name);
  const descriptionWords = wordsOf(description);
  const aliasTerms = SEARCH_ALIASES.filter((alias) =>
    alias.matches(name)
  ).flatMap((alias) => alias.terms);
  for (const alias of aliasTerms) {
    descriptionWords.add(alias);
  }
  const haystack =
    `${name} ${description} ${aliasTerms.join(" ")}`.toLowerCase();

  let score = 0;
  for (const term of terms) {
    if (words.includes(term)) {
      score += 12;
    } else if (name.toLowerCase().includes(term)) {
      score += 6;
    }
    if (descriptionWords.has(term)) {
      score += 3;
    } else if (haystack.includes(term)) {
      score += 1;
    }
  }
  return score;
}

// Finds tools for a query. Exact names come first. Otherwise tools are ranked by
// how well the query terms match, with ties broken by name so results are stable.
function matchTools(tools: ToolSet, query: string) {
  const trimmed = query.trim();
  const exact = trimmed.split(/[\s,]+/).filter((part) => part in tools);
  if (exact.length > 0) {
    return { matches: exact, more: [] as string[] };
  }

  const terms = trimmed
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  const ranked = Object.keys(tools)
    .map((name) => ({
      name,
      score: scoreTool(
        name,
        (tools[name] as { description?: string }).description ?? "",
        terms
      ),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .map((entry) => entry.name);

  return {
    matches: ranked.slice(0, MAX_MATCHES),
    more: ranked.slice(MAX_MATCHES, MAX_MATCHES + MAX_LISTED_MORE),
  };
}

// findTools is itself always on. `tools` must not contain findTools.
export function withToolFinder(tools: ToolSet): ToolSet {
  const findTools = tool({
    description: `Load the full parameters of tools from the hint list. The hints already name every tool, so this does not reveal a hidden catalog. Call it with tool names or keywords. Exact tool names all load. A keyword search loads up to ${MAX_MATCHES} tools, and up to ${MAX_LISTED_MORE} more matches are listed in moreMatches to load next. Then call those tools. Browser tools are named chusky_*. Forge and Reach are the credit catalogs for leads and enrichment. The computer tools are sandbox* and computer*.`,
    execute: ({ query }) => {
      const { matches, more } = matchTools(tools, query);
      if (matches.length === 0) {
        return {
          loaded: [],
          message: `No tool matched "${query}". Try other keywords from the hints.`,
        };
      }
      return {
        loaded: matches,
        message:
          more.length > 0
            ? `${more.length} more tools also matched and are listed in moreMatches. They are not hidden. Call findTools with those names to load them.`
            : undefined,
        moreMatches: more,
        tools: matches.map((name) => ({
          description:
            (tools[name] as { description?: string }).description ?? "",
          name,
        })),
      };
    },
    inputSchema: z.object({
      query: z
        .string()
        .min(1)
        .max(200)
        .describe("Tool names or keywords, separated by spaces or commas."),
    }),
  });

  return { findTools, ...tools };
}
