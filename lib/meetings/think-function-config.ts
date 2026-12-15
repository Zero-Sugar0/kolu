import type { CallToolDefinition } from "@/lib/voice/call-tool-schema";

// Adds the server endpoint to each function the meeting agent can call. Deepgram calls these
// endpoints on our server, so meetings run the same tools as calls. Pure, so it is tested.

// Read-only functions can run as the other person speaks. Everything else changes something
// (creates a task, posts to chat, leaves, or runs an app action), so it runs after the other
// person has finished their turn.
const READ_ONLY = new Set([
  "get_business_facts",
  "COMPOSIO_SEARCH_TOOLS",
  "COMPOSIO_GET_TOOL_SCHEMAS",
]);

export type ServerFunction = CallToolDefinition & {
  defer_until_eot: boolean;
  endpoint: {
    headers: { authorization: string };
    method: "POST";
    url: string;
  };
};

export function withServerEndpoints(
  definitions: CallToolDefinition[],
  input: { meetingId: string; publicUrl: string; token: string }
): ServerFunction[] {
  return definitions.map((definition) => ({
    ...definition,
    defer_until_eot: !READ_ONLY.has(definition.name),
    endpoint: {
      headers: { authorization: `Bearer ${input.token}` },
      method: "POST",
      url: `${input.publicUrl}/api/meetings/tools/${input.meetingId}/${definition.name}`,
    },
  }));
}
