import { tool } from "ai";
import { z } from "zod";
import {
  createMeeting,
  leaveMeeting,
  listMeetings,
  sendMeetingMessage,
} from "@/lib/meetings/recall";
export function createMeetingTools(userId: string) {
  return {
    meetingJoin: tool({
      description:
        "Join a business meeting using a Zoom, Google Meet, Microsoft Teams, Webex or GoTo Meeting URL. Creates Kolu's meeting bot with live English transcription. Only join when the user explicitly asks.",
      execute: async ({ meetingUrl, botName }) => {
        try {
          const m = await createMeeting(userId, meetingUrl, botName);
          return {
            botId: m.botId,
            botName: m.botName,
            meetingId: m.id,
            message:
              "Kolu is preparing to join. The host may need to admit the bot.",
            status: m.status,
          };
        } catch (e) {
          return {
            error: e instanceof Error ? e.message : "Could not join meeting.",
          };
        }
      },
      inputSchema: z.object({
        botName: z.string().max(100).optional(),
        meetingUrl: z.string().url(),
      }),
    }),
    meetingLeave: tool({
      description:
        "Make Kolu's bot leave an active meeting using its meeting ID.",
      execute: async ({ meetingId }) => {
        try {
          const m = await leaveMeeting(userId, meetingId);
          return m
            ? { meetingId: m.id, status: m.status }
            : { error: "Meeting not found." };
        } catch (e) {
          return {
            error: e instanceof Error ? e.message : "Could not leave meeting.",
          };
        }
      },
      inputSchema: z.object({ meetingId: z.uuid() }),
    }),
    meetingList: tool({
      description:
        "List recent business meetings and check Kolu's meeting bot status.",
      execute: async () => ({
        meetings: (await listMeetings(userId)).map((m) => ({
          botName: m.botName,
          error: m.error,
          id: m.id,
          meetingUrl: m.meetingUrl,
          status: m.status,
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
        } catch (e) {
          return {
            error: e instanceof Error ? e.message : "Could not send message.",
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
