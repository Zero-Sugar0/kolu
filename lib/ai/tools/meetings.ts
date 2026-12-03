import { tool } from "ai";
import { z } from "zod";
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
    meetingJoin: tool({
      description:
        "Join a business meeting using a supported meeting URL. Creates Kolu's live Deepgram voice agent. Only join when the user explicitly asks.",
      execute: async ({ meetingUrl, botName, aiModel, voiceModel }) => {
        try {
          const item = await createMeeting(userId, {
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
              "Kolu is preparing to join. The host may need to admit the AI participant.",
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
        aiModel: z.string().optional(),
        botName: z.string().max(100).optional(),
        meetingUrl: z.string().url(),
        voiceModel: z.string().optional(),
      }),
    }),
    meetingLeave: tool({
      description:
        "Make Kolu's bot leave an active meeting using its meeting ID.",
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
        "List recent business meetings and check Kolu's meeting bot status.",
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
        "Send a short message to everyone in an active meeting using Kolu's bot.",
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
