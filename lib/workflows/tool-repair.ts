// Repairs a tool call the model made to a tool it has not loaded yet.
//
// Tools that are not always on are hidden until findTools loads them, so the
// model never sees their schemas. When the model calls one anyway, the SDK
// raises NoSuchToolError and the turn fails. Instead, the call becomes a
// findTools call for that name. The model then gets the tool's schema back,
// and calls the tool on the next step, as it does on the legacy route.

import { NoSuchToolError, type ToolSet } from "ai";

type ToolCallLike = { toolName: string; input: string };

export function repairUnloadedToolCall<T extends ToolCallLike>(
  toolCall: T,
  error: unknown,
  tools: ToolSet
): T | null {
  if (!NoSuchToolError.isInstance(error)) {
    return null;
  }
  const name = toolCall.toolName;
  // Only a tool that is registered but unloaded can be loaded. A name the
  // server does not have at all is a real error and stays one.
  if (name === "findTools" || !(name in tools)) {
    return null;
  }
  return {
    ...toolCall,
    input: JSON.stringify({ query: name }),
    toolName: "findTools",
  };
}
