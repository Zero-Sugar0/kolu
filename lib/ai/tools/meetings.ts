import { tool } from "ai";
import { z } from "zod";
import { getMeetingAgent, listMeetingAgents } from "@/lib/meetings/agents";
import {
  isMeetingModel,
  isMeetingVoice,
  MEETING_MODELS,
  MEETING_VOICES,
} from "@/lib/meetings/options";
import {
  createMeeting,
  leaveMeeting,
  listMeetings,
  sendMeetingMessage,
} from "@/lib/meetings/recall";

const defaultModel = MEETING_MODELS[0].id;
const defaultVoice = MEETING_VOICES[0].id;

export function createMeetingTools(userId: string) {
  return {
    meetingAgentList: tool({
      description:
        "List the meeting agents this business has created, with each one's name, role and apps. Use it before joining a meeting so you can pick the agent the owner wants.",
      execute: async () => {
        const agents = await listMeetingAgents(userId);
        return {
          agents: agents.map((agent) => ({
            apps: agent.apps.map((app) => app.name),
            id: agent.id,
            name: agent.name,
            role: agent.role,
          })),
        };
      },
      inputSchema: z.object({}),
    }),
    meetingJoin: tool({
      description:
        "Join a business meeting using a supported meeting URL. Creates Yed's live Deepgram voice agent. Only join when the user explicitly asks. Pass agentId of the meeting agent the owner chose. Call meetingAgentList first to see the agents, and only use the one the owner names or agrees to. The agent's apps are the only apps it can use in the meeting. Without an agentId the meeting has no apps at all.",
      execute: async ({
        agentId,
        meetingUrl,
        botName,
        aiModel,
        voiceModel,
      }) => {
        try {
          let agent: Awaited<ReturnType<typeof getMeetingAgent>>;
          if (agentId) {
            agent = await getMeetingAgent(userId, agentId);
            if (!agent) {
              return {
                error:
                  "No meeting agent has that id. Call meetingAgentList and choose one from it.",
              };
            }
          }
          const item = await createMeeting(userId, {
            agentId: agent?.id ?? null,
            aiModel: isMeetingModel(aiModel) ? aiModel : defaultModel,
            botName,
            meetingUrl,
            voiceModel: isMeetingVoice(voiceModel) ? voiceModel : defaultVoice,
          });
          return {
            aiModel: item.aiModel,
            botId: item.botId,
            botName: item.botName,
            meetingId: item.id,
            message:
              "Yed is preparing to join. The host may need to admit the AI participant.",
            status: item.status,
            voiceModel: item.voiceModel,
          };
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "Could not join meeting.",
          };
        }
      },
      inputSchema: z.object({
        agentId: z.uuid().optional(),
        aiModel: z.string().optional(),
        botName: z.string().max(100).optional(),
        meetingUrl: z.string().url(),
        voiceModel: z.string().optional(),
      }),
    }),
    meetingLeave: tool({
      description:
        "Make Yed's bot leave an active meeting using its meeting ID.",
      execute: async ({ meetingId }) => {
        try {
          const item = await leaveMeeting(userId, meetingId);
          return item
            ? { meetingId: item.id, status: item.status }
            : { error: "Meeting not found." };
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "Could not leave meeting.",
          };
        }
      },
      inputSchema: z.object({ meetingId: z.uuid() }),
    }),
    meetingList: tool({
      description:
        "List recent business meetings and check Yed's meeting bot status.",
      execute: async () => ({
        meetings: (await listMeetings(userId)).map((item) => ({
          aiModel: item.aiModel,
          botName: item.botName,
          error: item.error,
          id: item.id,
          meetingUrl: item.meetingUrl,
          status: item.status,
          voiceModel: item.voiceModel,
        })),
      }),
      inputSchema: z.object({}),
    }),
    meetingSendChat: tool({
      description:
        "Send a short message to everyone in an active meeting using Yed's bot.",
      execute: async ({ meetingId, message }) => {
        try {
          return await sendMeetingMessage(userId, meetingId, message);
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "Could not send message.",
          };
        }
      },
      inputSchema: z.object({
        meetingId: z.uuid(),
        message: z.string().min(1).max(2000),
      }),
    }),
  };
}
