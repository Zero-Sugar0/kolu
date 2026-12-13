import { tool } from "ai";
import { z } from "zod";
import { briefSchema as briefInput } from "@/lib/voice/brief";
import { placeCall } from "@/lib/voice/service";
import { getCall, listAgents, listPhoneNumbers } from "@/lib/voice/store";

const e164 = z
  .string()
  .regex(/^\+[1-9]\d{6,14}$/, "Full number starting with +");
const shortList = z.array(z.string().max(200)).max(5).optional();

export function createVoiceCallTools(userId: string) {
  return {
    callGet: tool({
      description:
        "Read the status, outcome and recent transcript of an outbound or inbound call the business owns.",
      execute: async ({ callId }) => {
        const call = await getCall(userId, callId);
        if (!call) {
          return { error: "Call not found." };
        }
        return {
          callId: call.id,
          direction: call.direction,
          endedReason: call.endedReason,
          purpose: call.purpose,
          status: call.status,
          transcript: call.transcript.slice(-20),
        };
      },
      inputSchema: z.object({ callId: z.uuid() }),
    }),
    callOptions: tool({
      description:
        "List the business's voice agents and phone numbers, with their IDs, so a call can be placed. Use before callPlace.",
      execute: async () => {
        const [agents, numbers] = await Promise.all([
          listAgents(userId),
          listPhoneNumbers(userId),
        ]);
        return {
          agents: agents.map((agent) => ({ id: agent.id, name: agent.name })),
          numbers: numbers.map((number) => ({
            agentId: number.agentId,
            e164: number.e164,
            id: number.id,
          })),
        };
      },
      inputSchema: z.object({}),
    }),
    callPlace: tool({
      description:
        "Place an outbound call for the business. Only call a number the owner asked you to call. The owner must approve each call in chat before it goes out, so the approval card shows exactly this number and brief. If the owner says no, do not call. The call opens with an automated-call disclosure and follows the brief.",
      execute: async (input) => {
        const parsedBrief = briefInput.safeParse({
          endWhen: input.endWhen ?? "",
          mustCollect: input.mustCollect ?? [],
          mustNotSay: input.mustNotSay ?? [],
          mustSay: input.mustSay ?? [],
          purpose: input.purpose,
        });
        if (!parsedBrief.success) {
          return {
            error: "The call brief is not valid. Check the purpose and lists.",
          };
        }
        const brief = parsedBrief.data;
        const result = await placeCall(userId, {
          agentId: input.agentId,
          brief,
          numberId: input.numberId,
          to: input.to,
        });
        if (!result.ok) {
          return { callId: result.callId, error: result.reason };
        }
        return {
          callId: result.callId,
          message:
            "The call is being placed. Use callGet to check its status and transcript.",
        };
      },
      inputSchema: z.object({
        agentId: z.uuid(),
        endWhen: z.string().max(300).optional(),
        mustCollect: shortList,
        mustNotSay: shortList,
        mustSay: shortList,
        numberId: z.uuid(),
        purpose: z.string().min(1).max(300),
        to: e164,
        userWords: z
          .string()
          .min(1)
          .max(300)
          .describe(
            "The user's own words that confirmed the call, quoted exactly."
          ),
      }),
    }),
  };
}
