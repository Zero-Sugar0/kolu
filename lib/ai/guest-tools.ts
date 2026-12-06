import type { ToolSet } from "ai";

// Guests who have not signed in can use only these tools: creating and editing
// documents, and checking the weather. Every other tool is left out of the turn,
// so the agent cannot call it and tells the person to sign in.
export const GUEST_TOOL_NAMES = [
  "createDocument",
  "editDocument",
  "updateDocument",
  "getWeather",
] as const;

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
