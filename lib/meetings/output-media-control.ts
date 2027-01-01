import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { meeting } from "@/lib/db/schema";
import {
  stopOutputMediaBody,
  webpageOutput,
} from "@/lib/meetings/output-media";
import { recall } from "@/lib/meetings/recall-http";
import { PublicError } from "@/lib/public-error";

const ENDED = ["done", "fatal", "call_ended", "left", "scheduled"];

async function ownedActiveMeeting(userId: string, meetingId: string) {
  const [item] = await db
    .select()
    .from(meeting)
    .where(and(eq(meeting.id, meetingId), eq(meeting.userId, userId)))
    .limit(1);
  if (!item) {
    throw new PublicError("Meeting not found.");
  }
  if (ENDED.includes(item.status)) {
    throw new PublicError("Meeting has ended.");
  }
  return item;
}

export async function startMeetingOutputMedia(input: {
  meetingId: string;
  target: "camera" | "screenshare";
  url: string;
  userId: string;
}) {
  const item = await ownedActiveMeeting(input.userId, input.meetingId);
  const media = webpageOutput(input.url);
  await recall(`/bot/${encodeURIComponent(item.botId)}/output_media/`, {
    body: JSON.stringify({ [input.target]: media }),
    method: "POST",
  });
  return { meetingId: item.id, sharing: true, target: input.target };
}

export async function stopMeetingOutputMedia(input: {
  meetingId: string;
  target: "camera" | "screenshare" | "all";
  userId: string;
}) {
  const item = await ownedActiveMeeting(input.userId, input.meetingId);
  await recall(`/bot/${encodeURIComponent(item.botId)}/output_media/`, {
    body: JSON.stringify(stopOutputMediaBody(input.target)),
    method: "DELETE",
  });
  return { meetingId: item.id, sharing: false, target: input.target };
}
