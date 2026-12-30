// Classify any background tool call: native tools, Composio slugs, and browser
// purchase tools. Pure, so every surface can share the same mapping.

import { CHUSKY_PURCHASE_TOOLS } from "@/lib/ai/tools/chuskybrowser/approval-rules";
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
