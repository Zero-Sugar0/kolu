import "server-only";

import { type ToolSet, tool } from "ai";
import { z } from "zod";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createTask } from "@/lib/business/store";
import { leaveMeeting, sendMeetingMessage } from "@/lib/meetings/recall";
import { getBusinessFacts } from "@/lib/voice/store";

// What the meeting agent can do while it speaks: everything the owner has
// connected, plus the business tools and the meeting's own chat and leave.
export async function meetingThinkTools(
  userId: string,
  meetingId: string
): Promise<ToolSet> {
  const apps = await getAppsAgentTools(userId);
  return {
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
}
