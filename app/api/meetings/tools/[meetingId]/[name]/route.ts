import { eq } from "drizzle-orm";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { meeting } from "@/lib/db/schema";
import { getMeetingAgent } from "@/lib/meetings/agents";
import { meetingLiveContext } from "@/lib/meetings/live-context";
import { actionsSummary } from "@/lib/meetings/think-actions";
import { verifyMeetingThinkToken } from "@/lib/meetings/think-auth";
import { meetingToolSet } from "@/lib/meetings/tool-set-cache";
import { runTool } from "@/lib/voice/call-tool-run";

// One function the meeting agent asked for. Deepgram calls this endpoint with the arguments as
// the request body. The request must carry this meeting's token, so a caller cannot run another
// meeting's tools. The result is text the agent can say.
export const maxDuration = 60;

const ENDED = ["done", "fatal", "call_ended", "left"];

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string; name: string }> }
) {
  const { meetingId, name } = await params;
  if (
    !verifyMeetingThinkToken(meetingId, request.headers.get("authorization"))
  ) {
    return new Response("Unauthorized", { status: 401 });
  }

  const [row] = await db
    .select()
    .from(meeting)
    .where(eq(meeting.id, meetingId))
    .limit(1);
  if (!row) {
    return new Response("Not found", { status: 404 });
  }
  if (ENDED.includes(row.status)) {
    return new Response("Meeting has ended", { status: 409 });
  }
  // The agent runs on the owner's plan, so a meeting without one cannot call tools.
  if (!(await entitledPlanFor(row.userId))) {
    return new Response("Choose a plan to use the agent", { status: 402 });
  }

  const agent = row.agentId
    ? await getMeetingAgent(row.userId, row.agentId)
    : undefined;
  const tools = await meetingToolSet(
    row.userId,
    meetingId,
    (agent?.apps ?? []).map((app) => app.slug)
  );
  // const started = Date.now();
  const text = await runTool(tools, meetingId, name, await request.text());
  const [after] = await db
    .select({
      actions: meeting.actions,
      chat: meeting.chat,
      participants: meeting.participants,
      transcript: meeting.transcript,
    })
    .from(meeting)
    .where(eq(meeting.id, meetingId))
    .limit(1);
  const log = actionsSummary(after?.actions ?? []);
  const live = meetingLiveContext({
    chat: after?.chat ?? [],
    lastSpeaker: after?.transcript.at(-1)?.speaker,
    participants: after?.participants ?? [],
  });
  // Debug log kept for later. This fired on every in-meeting tool call.
  // One line per call, so a meeting's tool use can be followed from the logs.
  // console.info("[meetings] tool call", {
  //   meetingId,
  //   ms: Date.now() - started,
  //   name,
  //   outcome: text.startsWith("That is taking too long")
  //     ? "timed_out"
  //     : "answered",
  //   resultChars: text.length,
  // });
  return new Response([text, log, live].filter(Boolean).join("\n\n"), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
