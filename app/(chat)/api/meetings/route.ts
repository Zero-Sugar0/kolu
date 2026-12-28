import { auth } from "@/app/(auth)/auth";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { getMeetingAgent } from "@/lib/meetings/agents";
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
  try {
    return Response.json({ meetings: await listMeetings(session.user.id) });
  } catch {
    return Response.json(
      { error: "Meetings could not be loaded." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!(await entitledPlanFor(session.user.id))) {
    return Response.json(
      { error: "Choose a plan to use meetings." },
      { status: 402 }
    );
  }
  const body = (await request.json().catch(() => null)) as {
    meetingUrl?: unknown;
    botName?: unknown;
    aiModel?: unknown;
    voiceModel?: unknown;
    action?: unknown;
    meetingId?: unknown;
    agentId?: unknown;
    cameraJpegB64?: unknown;
    cameraPageUrl?: unknown;
    inspectScreen?: unknown;
    joinAt?: unknown;
    screensharePageUrl?: unknown;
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
    if (typeof body.meetingUrl !== "string") {
      return Response.json(
        { error: "Provide a meeting link." },
        { status: 400 }
      );
    }
    // With an agent, its brain, voice and greeting are used. Without one, the
    // meeting uses the brain and voice it was sent with.
    let agent: Awaited<ReturnType<typeof getMeetingAgent>>;
    if (typeof body.agentId === "string") {
      agent = await getMeetingAgent(session.user.id, body.agentId);
      if (!agent) {
        return Response.json({ error: "Agent not found." }, { status: 404 });
      }
    }
    const aiModel = agent?.aiModel ?? body.aiModel;
    const voiceModel = agent?.voiceModel ?? body.voiceModel;
    if (
      (body.botName !== undefined && typeof body.botName !== "string") ||
      !isMeetingModel(aiModel) ||
      !isMeetingVoice(voiceModel)
    ) {
      return Response.json(
        { error: "Provide a meeting URL, AI model, and Deepgram voice." },
        { status: 400 }
      );
    }
    const item = await createMeeting(session.user.id, {
      agentId: agent?.id ?? null,
      aiModel,
      botName: body.botName,
      cameraJpegB64:
        typeof body.cameraJpegB64 === "string" ? body.cameraJpegB64 : undefined,
      cameraPageUrl:
        typeof body.cameraPageUrl === "string" ? body.cameraPageUrl : undefined,
      greeting: agent?.greeting,
      inspectScreen: body.inspectScreen === true,
      joinAt: typeof body.joinAt === "string" ? body.joinAt : undefined,
      meetingUrl: body.meetingUrl,
      screensharePageUrl:
        typeof body.screensharePageUrl === "string"
          ? body.screensharePageUrl
          : undefined,
      voiceModel,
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
