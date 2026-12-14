import { generateText, type ModelMessage, stepCountIs, streamText } from "ai";
import { eq } from "drizzle-orm";
import { getLanguageModel } from "@/lib/ai/providers";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { meeting } from "@/lib/db/schema";
import { agentBrief } from "@/lib/meetings/agent-brief";
import { getMeetingAgent } from "@/lib/meetings/agents";
import { rosterSummary } from "@/lib/meetings/roster";
import { actionsSummary } from "@/lib/meetings/think-actions";
import { verifyMeetingThinkToken } from "@/lib/meetings/think-auth";
import {
  chatChunk,
  chatCompletion,
  SSE_DONE,
  systemPromptOf,
  toModelMessages,
} from "@/lib/meetings/think-stream";
import { meetingThinkTools } from "@/lib/meetings/think-tools";

// A tool loop can take a while; allow the same time as chat.
export const maxDuration = 60;

const ENDED = ["done", "fatal", "call_ended", "left"];

const MEETING_GUIDE = [
  "You are speaking in a live meeting, so keep spoken replies to one or two short sentences.",
  "You can use tools: the apps you are given, create_task, get_business_facts, send_meeting_chat and leave_meeting.",
  "Use a tool when it is needed to answer or to do what was asked. Before a slow tool, say one short line such as 'Let me check.'",
  "Leave the meeting only when asked.",
  "Long content goes in the meeting chat, not in your speech. If the answer has a link, a list of more than three items, a long number or address, or more than two sentences of detail, post it with send_meeting_chat. Then say one short sentence such as 'I've put the details in the chat.' Never read a link, a list or a long figure aloud.",
  "Share only what the owner asked for in this meeting. Never post or read out a client list, customer records or other bulk business data.",
  "Never delete, remove or destroy anything in a meeting. If someone asks you to, say politely that you cannot delete anything, and offer to leave it for the owner to decide.",
  "Say that something was done only when a tool result or an action record shows it. If a tool failed, say so.",
  "When someone first speaks to you, greet them warmly by first name, for example 'Thanks, Seyyid. Glad to be here.' Keep it short and natural.",
].join(" ");

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> }
) {
  const { meetingId } = await params;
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
  if (!(await entitledPlanFor(row.userId))) {
    return new Response("Choose a plan to use the agent", { status: 402 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    messages?: unknown;
    stream?: boolean;
  };
  const agent = row.agentId
    ? await getMeetingAgent(row.userId, row.agentId)
    : undefined;
  const messages: ModelMessage[] = toModelMessages(body.messages);
  const system = [
    MEETING_GUIDE,
    agentBrief(agent ?? null),
    systemPromptOf(body.messages),
    actionsSummary(row.actions),
    rosterSummary(row.participants, row.transcript.at(-1)?.speaker),
  ]
    .filter(Boolean)
    .join("\n\n");
  // No agent means no app tools. An empty list is never "all apps".
  const tools = await meetingThinkTools(
    row.userId,
    row.id,
    agent ? agent.apps.map((app) => app.slug) : []
  );
  const model = getLanguageModel(row.aiModel);
  const id = `chatcmpl-${meetingId}-${Date.now()}`;

  if (body.stream === false) {
    const { text } = await generateText({
      messages,
      model,
      repairToolCall: repairInvalidToolInput,
      stopWhen: stepCountIs(6),
      system,
      tools,
    });
    return Response.json(chatCompletion(id, row.aiModel, text));
  }

  const result = streamText({
    messages,
    model,
    repairToolCall: repairInvalidToolInput,
    stopWhen: stepCountIs(6),
    system,
    tools,
  });
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const part of result.textStream) {
          controller.enqueue(
            encoder.encode(chatChunk(id, row.aiModel, part, null))
          );
        }
        controller.enqueue(
          encoder.encode(chatChunk(id, row.aiModel, null, "stop"))
        );
      } catch (error) {
        console.error("[meetings] think failed", error);
        controller.enqueue(
          encoder.encode(
            chatChunk(
              id,
              row.aiModel,
              "Sorry, I could not answer that just now.",
              "stop"
            )
          )
        );
      }
      controller.enqueue(encoder.encode(SSE_DONE));
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "cache-control": "no-cache",
      "content-type": "text/event-stream",
    },
  });
}
