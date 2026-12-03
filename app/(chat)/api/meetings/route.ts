import { auth } from "@/app/(auth)/auth";
import { isMeetingModel, isMeetingVoice } from "@/lib/meetings/options";
import {
  createMeeting,
  leaveMeeting,
  listMeetings,
} from "@/lib/meetings/recall";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return Response.json({ meetings: await listMeetings(session.user.id) });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    meetingUrl?: unknown;
    botName?: unknown;
    aiModel?: unknown;
    voiceModel?: unknown;
    action?: unknown;
    meetingId?: unknown;
  } | null;
  if (!body) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    if (body.action === "leave" && typeof body.meetingId === "string") {
      const item = await leaveMeeting(session.user.id, body.meetingId);
      return item
        ? Response.json({ meeting: item })
        : Response.json({ error: "Meeting not found." }, { status: 404 });
    }
    if (
      typeof body.meetingUrl !== "string" ||
      (body.botName !== undefined && typeof body.botName !== "string") ||
      !isMeetingModel(body.aiModel) ||
      !isMeetingVoice(body.voiceModel)
    ) {
      return Response.json(
        { error: "Provide a meeting URL, AI model, and Deepgram voice." },
        { status: 400 }
      );
    }
    const item = await createMeeting(session.user.id, {
      aiModel: body.aiModel,
      botName: body.botName,
      meetingUrl: body.meetingUrl,
      voiceModel: body.voiceModel,
    });
    return Response.json({ meeting: item }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Meeting request failed.",
      },
      { status: 400 }
    );
  }
}
