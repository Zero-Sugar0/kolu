import type { ToolSet } from "ai";
import {
  cachedToolHints,
  hintsSayReadOnly,
  prefetchToolHints,
} from "@/lib/composio/tool-hints";

// Composio's meta-tools that sub-agents may use. Search and schema lookups are
// reads. Connection links only open Composio's sign-in page for the user.
const ALLOWED_META_TOOLS = new Set([
  "COMPOSIO_GET_TOOL_SCHEMAS",
  "COMPOSIO_MANAGE_CONNECTIONS",
  "COMPOSIO_SEARCH_TOOLS",
]);

const READ_VERBS = new Set([
  "COUNT",
  "DESCRIBE",
  "FETCH",
  "FIND",
  "GET",
  "LIST",
  "LOOKUP",
  "QUERY",
  "READ",
  "RETRIEVE",
  "SEARCH",
  "VIEW",
]);

// Any of these in a slug makes it a change, even alongside a read verb
// (SEARCH_AND_DELETE is not a read).
const WRITE_VERBS = new Set([
  "ADD",
  "ARCHIVE",
  "BOOK",
  "BUY",
  "CANCEL",
  "COPY",
  "CREATE",
  "DELETE",
  "EXECUTE",
  "FORWARD",
  "INVITE",
  "MOVE",
  "PATCH",
  "PAY",
  "POST",
  "PUT",
  "REMOVE",
  "REPLY",
  "SEND",
  "SET",
  "SUBMIT",
  "UPDATE",
  "UPLOAD",
  "WRITE",
  "PURGE",
  "ARCHIVE",
  "TRASH",
]);

function nameLooksReadOnly(slug: string) {
  const words = slug.toUpperCase().split("_");
  return (
    words.some((word) => READ_VERBS.has(word)) &&
    !words.some((word) => WRITE_VERBS.has(word))
  );
}

// True only when Composio metadata says the action reads, or when metadata is
// missing and the name is a conservative read. A mutating action with a
// misleading name is refused once hints are loaded. Unknown actions stay
// refused when hints are present and do not say read-only.
function readOnlyFromHints(
  slug: string,
  hints: ReturnType<typeof cachedToolHints>
) {
  if (!hints) {
    return nameLooksReadOnly(slug);
  }
  if (hints.destructiveHint) {
    return false;
  }
  if (hintsSayReadOnly(hints)) {
    return true;
  }
  // Metadata can omit readOnlyHint. A write method still refuses the action.
  // Otherwise a clear read name is enough, so ordinary reads stay approval-free.
  if (
    hints.httpMethod &&
    hints.httpMethod !== "GET" &&
    hints.httpMethod !== "HEAD"
  ) {
    return false;
  }
  return nameLooksReadOnly(slug);
}

export function isReadOnlyAppTool(slug: string) {
  return readOnlyFromHints(slug, cachedToolHints(slug));
}

export async function isReadOnlyAppToolAsync(slug: string) {
  await prefetchToolHints([slug]);
  return readOnlyFromHints(slug, cachedToolHints(slug));
}

// The app tool slugs in a multi-execute call, or null if the input does not
// have the expected shape. Null is refused, so an unknown shape cannot write.
function slugsOf(input: unknown): string[] | null {
  const tools = (input as { tools?: unknown } | null)?.tools;
  if (!Array.isArray(tools) || tools.length === 0) {
    return null;
  }
  const slugs: string[] = [];
  for (const item of tools) {
    const slug = (item as { tool_slug?: unknown } | null)?.tool_slug;
    if (typeof slug !== "string") {
      return null;
    }
    slugs.push(slug);
  }
  return slugs;
}

const REFUSAL = {
  error:
    "Sub-agents can only read app data. Ask the main assistant to make this change.",
  successful: false,
};

// The Composio tools a sub-agent may use. Multi-execute is wrapped so that it
// runs only read actions. Other meta-tools (workbench, bash, sandbox) are left
// out, because they can change things.
export function readOnlyAppsTools(appsTools: ToolSet): ToolSet {
  const result: ToolSet = {};
  for (const [name, definition] of Object.entries(appsTools)) {
    if (ALLOWED_META_TOOLS.has(name)) {
      result[name] = definition;
      continue;
    }
    if (name !== "COMPOSIO_MULTI_EXECUTE_TOOL") {
      continue;
    }
    const original = definition as unknown as {
      execute?: (input: unknown, options: unknown) => unknown;
    };
    if (!original.execute) {
      continue;
    }
    result[name] = {
      ...definition,
      execute: async (input: unknown, options: unknown) => {
        const slugs = slugsOf(input);
        if (!slugs) {
          return REFUSAL;
        }
        await prefetchToolHints(slugs);
        const allowed = await Promise.all(
          slugs.map((slug) => isReadOnlyAppToolAsync(slug))
        );
        if (allowed.some((ok) => !ok)) {
          return REFUSAL;
        }
        return original.execute?.(input, options);
      },
    } as unknown as ToolSet[string];
  }
  return result;
}
