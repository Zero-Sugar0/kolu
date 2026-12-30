import "server-only";

import { get } from "@vercel/blob";
import { generateText } from "ai";
import { and, eq } from "drizzle-orm";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { db } from "@/lib/db/queries";
import { meeting } from "@/lib/db/schema";

export async function inspectMeetingScreen(input: {
  meetingId: string;
  userId: string;
}) {
  const [item] = await db
    .select()
    .from(meeting)
    .where(
      and(eq(meeting.id, input.meetingId), eq(meeting.userId, input.userId))
    )
    .limit(1);
  if (!item) {
    return { error: "Meeting not found." };
  }
  if (!item.inspectScreen) {
    return {
      available: false,
      note: "Screenshare vision was not enabled for this meeting.",
    };
  }
  const frame = item.screenshareFrame;
  if (!frame) {
    return {
      available: false,
      note: "No screenshare frame has been captured yet.",
    };
  }
  let description: string | null = null;
  if (frame.blobPath) {
    try {
      const stored = await get(frame.blobPath, { access: "private" });
      if (stored?.statusCode === 200) {
        const bytes = Buffer.from(
          await new Response(stored.stream).arrayBuffer()
        );
        const result = await generateText({
          messages: [
            {
              content: [
                {
                  text: "Describe what is visible on this meeting screenshare. Be concise and factual. If the image is blank, say so.",
                  type: "text",
                },
                { image: bytes, type: "image" },
              ],
              role: "user",
            },
          ],
          model: getLanguageModel(DEFAULT_CHAT_MODEL),
        });
        description = result.text.trim() || null;
      }
    } catch {
      description = null;
    }
  }
  return {
    available: true,
    capturedAt: frame.capturedAt,
    description,
    participantName: frame.participantName,
    relativeSeconds: frame.relativeSeconds,
  };
}
