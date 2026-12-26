import type { ToolSet } from "ai";
import { withToolFinder } from "@/lib/ai/tool-pool";

// Guests who have not signed in can use only these tools: creating and editing
// documents, and checking the weather. Every other tool is left out of the turn,
// so the agent cannot call it and tells the person to sign in.
export const GUEST_TOOL_NAMES = [
  "createDocument",
  "editDocument",
  "updateDocument",
  "getWeather",
  "find_skill",
  "list_skills",
  "load_skill",
  "read_skill_resource",
] as const;

// Adds findTools for signed-in users only. A guest's tools are fixed, so the finder
// would only show them a tool list they cannot use.
export function withToolFinderFor(
  tools: ToolSet,
  userType: "guest" | "regular"
): ToolSet {
  return userType === "guest" ? tools : withToolFinder(tools);
}

export function toolsForUserType(
  tools: ToolSet,
  userType: "guest" | "regular"
): ToolSet {
  if (userType !== "guest") {
    return tools;
  }
  const allowed = new Set<string>(GUEST_TOOL_NAMES);
  return Object.fromEntries(
    Object.entries(tools).filter(([name]) => allowed.has(name))
  );
}
