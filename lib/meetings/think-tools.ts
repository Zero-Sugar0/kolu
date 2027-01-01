import "server-only";

import { type ToolSet, tool } from "ai";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { createTask, getUserTimeZone } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { meeting } from "@/lib/db/schema";
import { isDecisionsEnabled } from "@/lib/decisions/config";
import { unifiedApprovalDecision } from "@/lib/decisions/unified";
import { chatSummary } from "@/lib/meetings/chat";
import { inspectMeetingScreen } from "@/lib/meetings/inspect-screen";
import { meetingLiveContext } from "@/lib/meetings/live-context";
import { createMeetingNativeTools } from "@/lib/meetings/native-tools";
import {
  startMeetingOutputMedia,
  stopMeetingOutputMedia,
} from "@/lib/meetings/output-media-control";
import { leaveMeeting, sendMeetingMessage } from "@/lib/meetings/recall";
import { rosterSummary } from "@/lib/meetings/roster";
import {
  argsKey,
  findDoneAction,
  isFailedResult,
  isMutatingTool,
  summarizeResult,
} from "@/lib/meetings/think-actions";
import { createApproval } from "@/lib/missions/store";
import { classifyBackgroundToolAsync } from "@/lib/policy/classify";
import { actionIdempotencyKey } from "@/lib/policy/hash";
import { withSkillGate } from "@/lib/skills/gate";
import { guardCalendarWrites } from "@/lib/voice/calendar-guard";
import { getBusinessFacts } from "@/lib/voice/store";

// What the meeting agent can do while it speaks: the business tools, the
// meeting's own chat and leave, and only the connected apps the meeting's agent
// was given. A meeting with no agent gets no app tools (an empty list), never
// every connected app.
async function meetingRequest(meetingId: string): Promise<string> {
  const [row] = await db
    .select({
      chat: meeting.chat,
      meetingUrl: meeting.meetingUrl,
      participants: meeting.participants,
      transcript: meeting.transcript,
    })
    .from(meeting)
    .where(eq(meeting.id, meetingId))
    .limit(1);
  if (!row) {
    return `Meeting ${meetingId}`;
  }
  const recent = row.transcript
    .slice(-8)
    .map((line) => `${line.speaker}: ${line.text}`)
    .join("\n");
  const lastSpeaker = row.transcript.at(-1)?.speaker;
  return [
    `Meeting ${row.meetingUrl}`,
    meetingLiveContext({
      chat: row.chat ?? [],
      lastSpeaker,
      participants: row.participants ?? [],
    }),
    recent,
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 4000);
}

export async function meetingThinkTools(
  userId: string,
  meetingId: string,
  appSlugs: string[]
): Promise<ToolSet> {
  const apps = await getAppsAgentTools(userId, appSlugs);
  const knowledge = createKnowledgeTools(userId);
  const zone = (await getUserTimeZone(userId)) ?? "UTC";
  const native = createMeetingNativeTools(userId, zone);
  // The live agent keeps the meeting tools from before the Railway split,
  // plus chat and screenshare. A greeting is still answered out loud first.
  const tools: ToolSet = {
    ...apps,
    ...native,
    create_task: tool({
      description:
        "Create a task for the business owner: a follow-up or an action item agreed in the meeting.",
      execute: async (input) => {
        const { task } = await createTask({
          description: input.description ?? "",
          idempotencyKey: `meeting:${meetingId}:${input.title}`,
          title: input.title,
          userId,
        });
        return { saved: true, taskId: task.id };
      },
      inputSchema: z.object({
        description: z.string().max(2000).optional(),
        title: z.string().min(1).max(200),
      }),
    }),
    get_business_facts: tool({
      description:
        "Get what this business does and its details. Use it whenever you need facts about the business.",
      execute: async () => getBusinessFacts(userId),
      inputSchema: z.object({}),
    }),
    inspect_screen: tool({
      description:
        "Look at the latest screenshare in this meeting. Use it when someone is presenting and you need to know what is on screen.",
      execute: async () => inspectMeetingScreen({ meetingId, userId }),
      inputSchema: z.object({}),
    }),
    knowledgeRead: knowledge.knowledgeRead,
    knowledgeSearch: knowledge.knowledgeSearch,
    leave_meeting: tool({
      description:
        "Leave the meeting. Use it only when the host or the owner asks you to leave, or the meeting is over.",
      execute: async () => {
        await leaveMeeting(userId, meetingId);
        return { left: true };
      },
      inputSchema: z.object({}),
    }),
    meeting_roster: tool({
      description:
        "See who is in the meeting now, who is speaking, and who has a camera or screen share on.",
      execute: async () => {
        const [row] = await db
          .select({
            participants: meeting.participants,
            transcript: meeting.transcript,
          })
          .from(meeting)
          .where(eq(meeting.id, meetingId))
          .limit(1);
        const summary = rosterSummary(
          row?.participants ?? [],
          row?.transcript.at(-1)?.speaker
        );
        return summary || "No participants are listed yet.";
      },
      inputSchema: z.object({}),
    }),
    read_meeting_chat: tool({
      description:
        "Read recent messages people typed in the meeting chat. Use it when someone refers to the chat, pastes a link, or asks a question in writing.",
      execute: async () => {
        const [row] = await db
          .select({ chat: meeting.chat })
          .from(meeting)
          .where(eq(meeting.id, meetingId))
          .limit(1);
        const summary = chatSummary(row?.chat ?? []);
        return summary || "No meeting chat messages have arrived yet.";
      },
      inputSchema: z.object({}),
    }),
    send_meeting_chat: tool({
      description:
        "Post a message in the meeting chat for everyone. Use it for links, lists or details that are easier to read than to hear.",
      execute: async (input) =>
        sendMeetingMessage(userId, meetingId, input.message),
      inputSchema: z.object({ message: z.string().min(1).max(2000) }),
    }),
    share_meeting_media: tool({
      description:
        "Start or stop sharing a public HTTPS webpage on the bot camera or screenshare.",
      execute: async (input) => {
        if (input.action === "stop") {
          return await stopMeetingOutputMedia({
            meetingId,
            target: input.target,
            userId,
          });
        }
        if (!input.url || input.target === "all") {
          return {
            error: "Provide an HTTPS URL and choose camera or screenshare.",
          };
        }
        return await startMeetingOutputMedia({
          meetingId,
          target: input.target,
          url: input.url,
          userId,
        });
      },
      inputSchema: z.object({
        action: z.enum(["start", "stop"]),
        target: z.enum(["camera", "screenshare", "all"]),
        url: z.string().url().optional(),
      }),
    }),
  };
  const raw = { ...tools, ...skillTools };
  const approved: ToolSet = {};
  for (const [name, definition] of Object.entries(raw)) {
    const original = definition as ToolSet[string] & {
      execute?: (input: unknown, options: unknown) => Promise<unknown>;
    };
    if (!original.execute) {
      approved[name] = definition;
      continue;
    }
    approved[name] = {
      ...original,
      execute: async (input: unknown, options: unknown) => {
        if (isDecisionsEnabled()) {
          const action = await classifyBackgroundToolAsync(name, input);
          const decision = await unifiedApprovalDecision({
            action,
            name,
            payload: input,
            userId,
            userRequest: await meetingRequest(meetingId),
          });
          if (!decision.allow) {
            const approval = await createApproval({
              action,
              idempotencyKey: actionIdempotencyKey({
                name,
                payload: input,
                scope: meetingId,
                surface: "event",
              }),
              missionId: null,
              payload: { input, meetingId, toolName: name },
              reason: decision.reason,
              summary: `${name} in a meeting`,
              userId,
            });
            return {
              approvalId: approval.id,
              note: "Waiting for the owner's approval. Do not retry this action, and do not say you cannot do it.",
              reason: decision.reason,
              status: "queued_for_approval",
            };
          }
        }
        return original.execute?.(input, options);
      },
    } as ToolSet[string];
  }
  return recordActions(
    withSkillGate(guardCalendarWrites(approved), {
      scope: meetingId,
      userId,
    }),
    meetingId
  );
}

async function loadActions(meetingId: string) {
  const [row] = await db
    .select({ actions: meeting.actions })
    .from(meeting)
    .where(eq(meeting.id, meetingId))
    .limit(1);
  return row?.actions ?? [];
}

// Every tool the meeting agent runs is written to the meeting row, whether it
// worked or not, so later replies can see what really happened.
async function appendAction(
  meetingId: string,
  action: {
    at: string;
    args: string;
    name: string;
    ok: boolean;
    result: string;
  }
) {
  try {
    await db
      .update(meeting)
      .set({
        actions: sql`${meeting.actions} || ${JSON.stringify([action])}::jsonb`,
      })
      .where(eq(meeting.id, meetingId));
  } catch (error) {
    console.error("[meetings] could not record a tool action", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      meetingId,
      name: action.name,
    });
  }
}

function recordActions(tools: ToolSet, meetingId: string): ToolSet {
  const out: ToolSet = {};
  for (const [name, toolDef] of Object.entries(tools)) {
    const original = toolDef.execute;
    if (!original) {
      out[name] = toolDef;
      continue;
    }
    out[name] = {
      ...toolDef,
      execute: async (input: unknown, options: unknown) => {
        const args = argsKey(input);
        // A send, create or delete the agent already made with the same
        // arguments is not made again.
        if (isMutatingTool(name)) {
          const done = findDoneAction(await loadActions(meetingId), name, args);
          if (done) {
            return {
              alreadyDone: true,
              earlierResult: done.result,
              note: "This exact action already succeeded earlier in the meeting, so it was not repeated.",
            };
          }
        }
        const at = new Date().toISOString();
        let result: unknown;
        try {
          result = await original(input as never, options as never);
          return result;
        } catch (error) {
          result = {
            error: error instanceof Error ? error.message : "Tool failed",
          };
          throw error;
        } finally {
          await appendAction(meetingId, {
            args,
            at,
            name,
            ok: !isFailedResult(result),
            result: summarizeResult(result),
          });
        }
      },
    } as typeof toolDef;
  }
  return out;
}
