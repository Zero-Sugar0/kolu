import "server-only";

import { type ToolSet, tool } from "ai";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { meeting } from "@/lib/db/schema";
import { leaveMeeting, sendMeetingMessage } from "@/lib/meetings/recall";
import {
  argsKey,
  findDoneAction,
  isFailedResult,
  isMutatingTool,
  summarizeResult,
} from "@/lib/meetings/think-actions";
import { guardCalendarWrites } from "@/lib/voice/calendar-guard";
import { getBusinessFacts } from "@/lib/voice/store";

// What the meeting agent can do while it speaks: the business tools, the
// meeting's own chat and leave, and only the connected apps the meeting's agent
// was given. A meeting with no agent gets no app tools (an empty list), never
// every connected app.
export async function meetingThinkTools(
  userId: string,
  meetingId: string,
  appSlugs: string[]
): Promise<ToolSet> {
  const apps = await getAppsAgentTools(userId, appSlugs);
  const knowledge = createKnowledgeTools(userId);
  const tools: ToolSet = {
    ...apps,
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
    send_meeting_chat: tool({
      description:
        "Post a message in the meeting chat for everyone. Use it for links, lists or details that are easier to read than to hear.",
      execute: async (input) =>
        sendMeetingMessage(userId, meetingId, input.message),
      inputSchema: z.object({ message: z.string().min(1).max(2000) }),
    }),
  };
  return recordActions(guardCalendarWrites(tools), meetingId);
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
