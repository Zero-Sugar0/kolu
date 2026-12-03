import { tool } from "ai";
import { z } from "zod";
import { createMeeting, leaveMeeting, listMeetings, sendMeetingMessage } from "@/lib/meetings/recall";
import { isMeetingModel, isMeetingVoice, MEETING_MODELS, MEETING_VOICES } from "@/lib/meetings/options";

const defaultModel = MEETING_MODELS[0].id;
const defaultVoice = MEETING_VOICES[0].id;

export function createMeetingTools(userId: string) {
  return {
    meetingJoin: tool({
      description: "Join a business meeting using a supported meeting URL. Creates Kolu's live Deepgram voice agent. Only join when the user explicitly asks.",
      inputSchema: z.object({
        meetingUrl: z.string().url(),
        botName: z.string().max(100).optional(),
        aiModel: z.string().optional(),
        voiceModel: z.string().optional(),
      }),
      execute: async ({ meetingUrl, botName, aiModel, voiceModel }) => {
        try {
          const item = await createMeeting(userId, {
            meetingUrl,
            botName,
            aiModel: isMeetingModel(aiModel) ? aiModel : defaultModel,
            voiceModel: isMeetingVoice(voiceModel) ? voiceModel : defaultVoice,
          });
          return {
            meetingId: item.id,
            botId: item.botId,
            botName: item.botName,
            status: item.status,
            aiModel: item.aiModel,
            voiceModel: item.voiceModel,
            message: "Kolu is preparing to join. The host may need to admit the AI participant.",
          };
        } catch (error) {
          return { error: error instanceof Error ? error.message : "Could not join meeting." };
        }
      },
    }),
    meetingList: tool({
      description: "List recent business meetings and check Kolu's meeting bot status.",
      inputSchema: z.object({}),
      execute: async () => ({
        meetings: (await listMeetings(userId)).map((item) => ({
          id: item.id,
          botName: item.botName,
          status: item.status,
          meetingUrl: item.meetingUrl,
          aiModel: item.aiModel,
          voiceModel: item.voiceModel,
          error: item.error,
        })),
      }),
    }),
    meetingLeave: tool({
      description: "Make Kolu's bot leave an active meeting using its meeting ID.",
      inputSchema: z.object({ meetingId: z.uuid() }),
      execute: async ({ meetingId }) => {
        try {
          const item = await leaveMeeting(userId, meetingId);
          return item ? { meetingId: item.id, status: item.status } : { error: "Meeting not found." };
        } catch (error) {
          return { error: error instanceof Error ? error.message : "Could not leave meeting." };
        }
      },
    }),
    meetingSendChat: tool({
      description: "Send a short message to everyone in an active meeting using Kolu's bot.",
      inputSchema: z.object({ meetingId: z.uuid(), message: z.string().min(1).max(2000) }),
      execute: async ({ meetingId, message }) => {
        try {
          return await sendMeetingMessage(userId, meetingId, message);
        } catch (error) {
          return { error: error instanceof Error ? error.message : "Could not send message." };
        }
      },
    }),
  };
}
