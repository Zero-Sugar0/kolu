import type { CallToolDefinition } from "@/lib/voice/call-tool-schema";

// Adds the server endpoint to each function the meeting agent can call. Deepgram calls these
// endpoints on our server, so meetings run the same tools as calls. Pure, so it is tested.
//
// Functions run as soon as the agent asks for them, exactly as on calls. A held function is
// dropped by the voice agent when anyone speaks, so the agent is left with no answer and goes
// quiet. Calls never hold a function, and neither do meetings now.
export type ServerFunction = CallToolDefinition & {
  defer_until_eot: false;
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
    defer_until_eot: false,
    endpoint: {
      headers: { authorization: `Bearer ${input.token}` },
      method: "POST",
      url: `${input.publicUrl}/api/meetings/tools/${input.meetingId}/${definition.name}`,
    },
  }));
}
