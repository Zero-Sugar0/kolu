// Classify any background tool call: native tools, Composio slugs, and browser
// purchase tools. Pure, so every surface can share the same mapping.

import { CHUSKY_PURCHASE_TOOLS } from "@/lib/ai/tools/chuskybrowser/approval-rules";
import { prefetchToolHints } from "@/lib/composio/tool-hints";
import { classifyNativeTool } from "@/lib/missions/native-tool-rules";
import { classifyToolCall, type MissionAction } from "@/lib/missions/rules";

const PURCHASE_TOOLS = new Set<string>(CHUSKY_PURCHASE_TOOLS);
const COMPOSIO_SLUG = /^[A-Z0-9_]+$/;
const COMPOSIO_RESEARCH = new Set([
  "COMPOSIO_GET_TOOL_SCHEMAS",
  "COMPOSIO_SEARCH_TOOLS",
  "COMPOSIO_SESSION_STATUS",
]);

export function classifyBackgroundTool(
  name: string,
  input: unknown
): MissionAction {
  if (PURCHASE_TOOLS.has(name)) {
    return "pay";
  }
  if (COMPOSIO_RESEARCH.has(name)) {
    return "research";
  }
  if (COMPOSIO_SLUG.test(name)) {
    return classifyToolCall(name, input);
  }
  return classifyNativeTool(name);
}

function composioSlugs(name: string, input: unknown): string[] {
  if (COMPOSIO_SLUG.test(name) && !name.startsWith("COMPOSIO_")) {
    return [name];
  }
  if (!/MULTI_EXECUTE|EXECUTE_TOOL|BATCH/i.test(name)) {
    return [];
  }
  const found: string[] = [];
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") {
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }
    const record = value as Record<string, unknown>;
    for (const key of ["tool_slug", "toolSlug", "slug"]) {
      const slug = record[key];
      if (typeof slug === "string" && COMPOSIO_SLUG.test(slug)) {
        found.push(slug);
      }
    }
    for (const nested of Object.values(record)) {
      if (nested && typeof nested === "object") {
        visit(nested);
      }
    }
  };
  visit(input);
  return [...new Set(found)];
}

// Loads Composio hints, then classifies. Research stays fast because hints are
// cached after the first lookup. Unknown actions stay drafts unless metadata
// marks them read-only, a payment, a deletion, or a send.
export async function classifyBackgroundToolAsync(
  name: string,
  input: unknown
): Promise<MissionAction> {
  await prefetchToolHints(composioSlugs(name, input));
  return classifyBackgroundTool(name, input);
}
