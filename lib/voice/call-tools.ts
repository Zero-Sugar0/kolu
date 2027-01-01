import "server-only";

import { type ToolSet, tool } from "ai";
import { z } from "zod";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createCalendarTools } from "@/lib/ai/tools/calendar";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createOwnerNotifyTools } from "@/lib/ai/tools/owner-notify";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { createTimerTools } from "@/lib/ai/tools/timers";
import { createTask, getUserTimeZone } from "@/lib/business/store";
import type { VoiceCall } from "@/lib/db/schema";
import { isDecisionsEnabled } from "@/lib/decisions/config";
import { unifiedApprovalDecision } from "@/lib/decisions/unified";
import { createApproval } from "@/lib/missions/store";
import { classifyBackgroundToolAsync } from "@/lib/policy/classify";
import { actionIdempotencyKey } from "@/lib/policy/hash";
import { withSkillGate } from "@/lib/skills/gate";
import { scheduleTimer } from "@/lib/timers/service";
import { appSlugsForCall } from "@/lib/voice/brief";
import { guardCalendarWrites } from "@/lib/voice/calendar-guard";
import {
  type CallToolDefinition,
  callToolDefinitions,
} from "@/lib/voice/call-tool-schema";
import { scheduleCallbackCall } from "@/lib/voice/callback";
import { E164_PATTERN } from "@/lib/voice/callback-rules";
import { notifyOwner } from "@/lib/voice/notify";
import {
  addDoNotCall,
  appendMessage,
  getAgentById,
  getBusinessFacts,
  isDoNotCall,
} from "@/lib/voice/store";

// Everything the call agent can do, for one call: the owner's connected apps
// (Composio finds and runs the right one for each job) plus the business tools
// a call needs. Built once per call and reused for a short time.
const CACHE_MS = 15 * 60 * 1000;
const cache = new Map<string, { expires: number; tools: ToolSet }>();

function nativeTools(call: VoiceCall, zone: string): ToolSet {
  const { userId } = call;
  const timers = createTimerTools(userId, undefined, zone);
  const knowledge = createKnowledgeTools(userId);
  const memory = createMemoryFileTools(userId);
  const time = createBusinessTools(userId, zone);
  const localTime = (date: Date) =>
    date.toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: zone,
    });
  const counterparty =
    call.direction === "inbound" ? call.fromNumber : call.toNumber;
  const now = () => new Date().toISOString();

  return {
    create_task: tool({
      description:
        "Create a task for the business owner: a follow-up, paperwork, or anything they must do.",
      execute: async (input) => {
        const { task } = await createTask({
          description: input.description ?? "",
          idempotencyKey: `call:${call.id}:${input.title}`,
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
        "Get what this business does, what you may and may not do, and the purpose of this call. Use it whenever you need facts about the business.",
      execute: async () => {
        const agent = call.agentId
          ? await getAgentById(call.agentId)
          : undefined;
        return {
          business: await getBusinessFacts(userId),
          mayDo: agent?.mayDo ?? "",
          mayNotDo: agent?.mayNotDo ?? "",
          purpose: call.purpose ?? "",
        };
      },
      inputSchema: z.object({}),
    }),

    log_outcome: tool({
      description:
        "Record what happened on this call in one or two plain sentences, for the owner's records.",
      execute: async (input) => {
        await appendMessage(call.id, {
          at: now(),
          callbackNumber: null,
          callerName: "Call outcome",
          reason: input.summary,
        });
        return { saved: true };
      },
      inputSchema: z.object({ summary: z.string().min(1).max(1000) }),
    }),

    mark_do_not_call: tool({
      description:
        "Record that this number must never be called again. Use it only after the caller clearly asks you to stop calling, or after they say yes when you ask whether they want you to stop calling.",
      execute: async () => {
        if (!counterparty) {
          return { reason: "There is no number on this call.", saved: false };
        }
        const { getCallById } = await import("@/lib/voice/store");
        const current = await getCallById(call.id);
        const {
          callAllowsDoNotCall,
          handleStopCalling,
          requestStopCallingConfirmation,
        } = await import("@/lib/voice/stop-calling-handle");
        if (!current || !(await callAllowsDoNotCall(current))) {
          return await requestStopCallingConfirmation(
            call.id,
            Math.max(0, (current?.transcript.length ?? 1) - 1)
          );
        }
        if (!(await isDoNotCall(userId, counterparty))) {
          await addDoNotCall(userId, counterparty);
        }
        await handleStopCalling({ callId: call.id });
        return { saved: true };
      },
      inputSchema: z.object({}),
    }),

    request_callback: tool({
      description:
        "Log that someone wants a call back, with a time if they gave one, and add it to the owner's tasks.",
      execute: async (input) => {
        const number = input.callbackNumber ?? counterparty ?? "";
        const asked = input.when || "as soon as possible";
        await appendMessage(call.id, {
          at: now(),
          callbackNumber: number || null,
          callerName: input.name,
          reason: `Callback requested for ${asked}: ${input.reason}`,
        });
        await createTask({
          description: `${input.reason}. Number: ${number || "not given"}. Asked for: ${asked}.`,
          idempotencyKey: `callback:${call.id}:${input.name}`,
          title: `Call back ${input.name}`,
          userId,
        });
        await notifyOwner(
          userId,
          `Callback requested by ${input.name}: ${input.reason}`
        );
        return { saved: true };
      },
      inputSchema: z.object({
        callbackNumber: z.string().max(30).optional(),
        name: z.string().min(1).max(120),
        reason: z.string().min(1).max(1000),
        when: z.string().max(200).optional(),
      }),
    }),
    scheduleCallback: tool({
      description:
        "Call this person back later, yourself, at a set time. Use it when someone says they are busy and asks for a call back. The owner already approved the call that led here, so do not ask the owner first. The call only goes out in calling hours and never to a number on the do-not-call list.",
      execute: async (input) => {
        const to = input.to ?? counterparty ?? "";
        if (!E164_PATTERN.test(to)) {
          return {
            reason:
              "There is no full international number for the callback. Ask for it.",
            saved: false,
          };
        }
        if (!(call.agentId && call.phoneNumberId)) {
          return {
            reason: "This call has no agent or number to call from.",
            saved: false,
          };
        }
        const { fireAt } = await scheduleCallbackCall({
          agentId: call.agentId,
          delayMinutes: input.minutes,
          idempotencyKey: `callback-call:${call.id}:${input.purpose}`,
          label: `Callback: ${input.purpose}`.slice(0, 200),
          numberId: call.phoneNumberId,
          purpose: input.purpose,
          to,
          userId,
        });
        return { callsAt: localTime(fireAt), saved: true };
      },
      inputSchema: z.object({
        minutes: z.number().int().min(1).max(10_080),
        purpose: z.string().min(1).max(300),
        to: z.string().max(30).optional(),
      }),
    }),

    set_owner_reminder: tool({
      description:
        "Remind the business owner later with a short message. It sends a reminder only and calls nobody.",
      execute: async (input) => {
        const { timer } = await scheduleTimer({
          delaySeconds: input.minutes * 60,
          kind: "reminder",
          label: "Reminder from a call",
          payload: input.message,
          userId,
        });
        return {
          remindsAt: localTime(timer.fireAt ?? new Date()),
          saved: true,
        };
      },
      inputSchema: z.object({
        message: z.string().min(1).max(500),
        minutes: z.number().int().min(1).max(10_080),
      }),
    }),
    timerCancel: timers.timerCancel,

    timerList: timers.timerList,
    ...createCalendarTools(userId, { source: "agent", timeZone: zone }),
    dateMath: time.dateMath,
    getTime: time.getTime,
    knowledgeRead: knowledge.knowledgeRead,
    knowledgeSearch: knowledge.knowledgeSearch,
    listMemory: time.listMemory,
    listMemoryFiles: memory.listMemoryFiles,
    readMemoryFile: memory.readMemoryFile,
    searchMemoryFiles: memory.searchMemoryFiles,
    ...createOwnerNotifyTools(userId),
  };
}

async function callTools(call: VoiceCall): Promise<ToolSet> {
  const cached = cache.get(call.id);
  if (cached && cached.expires > Date.now()) {
    return cached.tools;
  }
  const agent = call.agentId ? await getAgentById(call.agentId) : undefined;
  const apps = await getAppsAgentTools(
    call.userId,
    appSlugsForCall(agent?.apps ?? [], call.brief)
  );
  const zone = (await getUserTimeZone(call.userId)) ?? "UTC";
  const raw = guardCalendarWrites({
    ...apps,
    ...nativeTools(call, zone),
    ...skillTools,
  });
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
            userId: call.userId,
            userRequest:
              call.purpose ??
              (call.brief ? JSON.stringify(call.brief).slice(0, 4000) : null),
          });
          if (!decision.allow) {
            const approval = await createApproval({
              action,
              idempotencyKey: actionIdempotencyKey({
                name,
                payload: input,
                scope: call.id,
                surface: "event",
              }),
              missionId: null,
              payload: { callId: call.id, input, toolName: name },
              reason: decision.reason,
              summary: `${name} on a call`,
              userId: call.userId,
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
  const tools = withSkillGate(approved, {
    scope: call.id,
    userId: call.userId,
  });
  console.info("[voice] call tools ready", {
    appTools: Object.keys(apps).length,
    callId: call.id,
    totalTools: Object.keys(tools).length,
  });
  cache.set(call.id, { expires: Date.now() + CACHE_MS, tools });
  return tools;
}

import { runTool } from "@/lib/voice/call-tool-run";

// The functions to advertise to the voice agent for this call.
export async function callFunctions(
  call: VoiceCall,
  provider: string
): Promise<CallToolDefinition[]> {
  return callToolDefinitions(await callTools(call), { provider });
}

// Runs one function the agent asked for, using this call's tool set.
export async function runCallTool(
  call: VoiceCall,
  name: string,
  rawArguments: string
): Promise<string> {
  return runTool(await callTools(call), call.id, name, rawArguments);
}
