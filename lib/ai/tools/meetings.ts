import { tool } from "ai";
import { z } from "zod";
import { getMeetingAgent, listMeetingAgents } from "@/lib/meetings/agents";
import {
  listMeetingCalendars,
  listUpcomingCalendarEvents,
} from "@/lib/meetings/calendar";
import { inspectMeetingScreen } from "@/lib/meetings/inspect-screen";
import {
  isMeetingModel,
  isMeetingVoice,
  MEETING_MODELS,
  MEETING_VOICES,
} from "@/lib/meetings/options";
import {
  startMeetingOutputMedia,
  stopMeetingOutputMedia,
} from "@/lib/meetings/output-media-control";
import {
  MEETING_PURPOSE_INSTRUCTIONS_MAX,
  MEETING_PURPOSE_MAX,
} from "@/lib/meetings/purpose";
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
    meetingCalendarList: tool({
      description:
        "List connected Recall calendars and upcoming synced meetings, including whether auto-join is on.",
      execute: async () => ({
        calendars: await listMeetingCalendars(userId),
        events: await listUpcomingCalendarEvents(userId),
      }),
      inputSchema: z.object({}),
    }),
    meetingInspectScreen: tool({
      description:
        "Read the latest screenshare frame from a live meeting that has screenshare vision enabled. Use it when someone is presenting slides or a screen and you need to know what is visible.",
      execute: async ({ meetingId }) =>
        inspectMeetingScreen({ meetingId, userId }),
      inputSchema: z.object({ meetingId: z.uuid() }),
    }),
    meetingJoin: tool({
      description:
        'Join a business meeting using a supported meeting URL. Creates Yed\'s live Deepgram voice agent. Only join when the user explicitly asks. Pass agentId of the meeting agent the owner chose. Call meetingAgentList first to see the agents, and only use the one the owner names or agrees to. The agent\'s apps are the only apps it can use in the meeting. Without an agentId the meeting has no apps at all. Pass joinAt as an ISO-8601 timestamp to schedule the bot for a future meeting instead of joining immediately. When the owner gives a purpose, pass it: write purpose as a short noun phrase safe to say to everyone in the meeting, for example "last quarter\'s losses". Put directives such as "handle it for me" and any private details in purposeInstructions. Never invent a purpose the owner did not give.',
      execute: async ({
        agentId,
        meetingUrl,
        botName,
        aiModel,
        voiceModel,
        joinAt,
        inspectScreen,
        cameraPageUrl,
        screensharePageUrl,
        purpose,
        purposeInstructions,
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
            cameraPageUrl,
            inspectScreen,
            joinAt,
            meetingUrl,
            purpose,
            purposeInstructions,
            screensharePageUrl,
            voiceModel: isMeetingVoice(voiceModel) ? voiceModel : defaultVoice,
          });
          return {
            aiModel: item.aiModel,
            botId: item.botId,
            botName: item.botName,
            joinAt: item.joinAt,
            meetingId: item.id,
            message:
              item.status === "scheduled"
                ? "Yed is scheduled to join at the requested time."
                : "Yed is preparing to join. The host may need to admit the AI participant.",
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
        cameraPageUrl: z.string().url().optional(),
        inspectScreen: z.boolean().optional(),
        joinAt: z.string().optional(),
        meetingUrl: z.string().url(),
        purpose: z.string().trim().max(MEETING_PURPOSE_MAX).optional(),
        purposeInstructions: z
          .string()
          .trim()
          .max(MEETING_PURPOSE_INSTRUCTIONS_MAX)
          .optional(),
        screensharePageUrl: z.string().url().optional(),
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
          joinAt: item.joinAt,
          meetingUrl: item.meetingUrl,
          purpose: item.purpose,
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
    meetingShareMedia: tool({
      description:
        "Start or stop sharing a public HTTPS webpage on Yed's camera or screenshare in an active meeting.",
      execute: async ({ action, meetingId, target, url }) => {
        try {
          if (action === "stop") {
            return await stopMeetingOutputMedia({
              meetingId,
              target,
              userId,
            });
          }
          if (!url) {
            return { error: "Provide the HTTPS webpage URL to share." };
          }
          if (target === "all") {
            return { error: "Choose camera or screenshare to start sharing." };
          }
          return await startMeetingOutputMedia({
            meetingId,
            target,
            url,
            userId,
          });
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : "Could not update meeting media.",
          };
        }
      },
      inputSchema: z.object({
        action: z.enum(["start", "stop"]),
        meetingId: z.uuid(),
        target: z.enum(["camera", "screenshare", "all"]),
        url: z.string().url().optional(),
      }),
    }),
  };
}
