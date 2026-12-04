import { type ModelMessage, type ToolSet, tool } from "ai";
import { z } from "zod";

// Every tool is registered, but the model only receives full schemas for the
// tools it needs. The system prompt lists a short hint per tool; findTools
// loads the schema of any tool the model asks for, and the load stays in
// effect for the rest of the chat because it is read back from earlier
// findTools results.

// Tools the model can always call without loading them first.
export const ALWAYS_ON_TOOLS = [
  "findTools",
  "getTime",
  "readMemoryFile",
  "searchMemoryFiles",
  "writeMemoryFile",
  "createDocument",
  "editDocument",
  "updateDocument",
  "requestSuggestions",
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
] as const;

// Composio's meta-tools (search, connections, execution) back the Apps flow,
// so they stay on for every step.
export function isAlwaysOn(name: string) {
  return (
    (ALWAYS_ON_TOOLS as readonly string[]).includes(name) ||
    name.startsWith("COMPOSIO_")
  );
}

const MAX_MATCHES = 12;
const MAX_LISTED_MORE = 30;
const MAX_HINT_LENGTH = 180;

// The first two sentences of a tool's description, short enough for the prompt.
// Two sentences say what a tool does and when to use it; one often does not.
export function toolHint(description: string | undefined) {
  const sentences = (description ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=\.)\s+/)
    .slice(0, 2)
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

export function activeToolNames(tools: ToolSet, messages: ModelMessage[]) {
  const active = new Set<string>(
    Object.keys(tools).filter((name) => isAlwaysOn(name))
  );
  for (const name of loadedToolNames(messages)) {
    if (name in tools) {
      active.add(name);
    }
  }
  return [...active];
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
    ],
  },
];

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
    description:
      "Load the full parameters of tools listed in the tool hints. Call it with tool names or keywords, then call the loaded tool. Use it before any tool that is not already available. Browser tools are named chusky_* and are found with words like browser, website or sign in.",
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
            ? `${more.length} more tools also matched. Search for a narrower keyword to load them.`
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
