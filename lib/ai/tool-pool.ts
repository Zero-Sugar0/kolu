import { type ModelMessage, type ToolSet, tool } from "ai";
import { z } from "zod";

// Every tool is registered, but the model only receives full schemas for the
// tools it needs. The system prompt lists a one-line hint per tool; findTools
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
] as const;

// Composio's meta-tools (search, connections, execution) back the Apps flow,
// so they stay on for every step.
export function isAlwaysOn(name: string) {
  return (
    (ALWAYS_ON_TOOLS as readonly string[]).includes(name) ||
    name.startsWith("COMPOSIO_")
  );
}

const MAX_MATCHES = 15;
const MAX_HINT_LENGTH = 140;

// First sentence of a tool's description, short enough for the prompt.
export function toolHint(description: string | undefined) {
  const firstSentence = (description ?? "").split(/(?<=\.)\s/)[0] ?? "";
  const hint = firstSentence.replace(/\s+/g, " ").trim();
  return hint.length > MAX_HINT_LENGTH
    ? `${hint.slice(0, MAX_HINT_LENGTH - 1)}…`
    : hint;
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
  terms: string;
}> = [
  {
    matches: (name) => name.startsWith("chusky_"),
    terms:
      "browser browse browsing web website webpage page site url open tab navigate click type scroll screenshot login sign-in purchase shop buy",
  },
];

function searchText(name: string, description: string) {
  const aliases = SEARCH_ALIASES.filter((alias) => alias.matches(name))
    .map((alias) => alias.terms)
    .join(" ");
  return `${name} ${description} ${aliases}`.toLowerCase();
}

function matchTools(tools: ToolSet, query: string) {
  const trimmed = query.trim();
  const names = Object.keys(tools);
  const exact = trimmed.split(/[\s,]+/).filter((part) => part in tools);
  if (exact.length > 0) {
    return exact;
  }

  const terms = trimmed
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  const scored = names
    .map((name) => {
      const description =
        (tools[name] as { description?: string }).description ?? "";
      const lowerName = name.toLowerCase();
      const text = searchText(name, description);
      let score = 0;
      for (const term of terms) {
        if (lowerName.includes(term)) {
          score += 10;
        }
        if (text.includes(term)) {
          score += 2;
        }
      }
      return { name, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, MAX_MATCHES).map((entry) => entry.name);
}

// findTools is itself always on. `tools` must not contain findTools.
export function withToolFinder(tools: ToolSet): ToolSet {
  const findTools = tool({
    description:
      "Load the full parameters of tools listed in the tool hints. Call it with tool names or keywords, then call the loaded tool. Use it before any tool that is not already available.",
    execute: ({ query }) => {
      const names = matchTools(tools, query);
      if (names.length === 0) {
        return {
          loaded: [],
          message: `No tool matched "${query}". Try other keywords from the hints.`,
        };
      }
      return {
        loaded: names,
        tools: names.map((name) => ({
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
