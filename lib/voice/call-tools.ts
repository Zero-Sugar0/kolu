import "server-only";

import { type ToolSet, tool } from "ai";
import { z } from "zod";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createTask } from "@/lib/business/store";
import type { VoiceCall } from "@/lib/db/schema";
import { appSlugsForCall } from "@/lib/voice/brief";
import {
  type CallToolDefinition,
  callToolDefinitions,
} from "@/lib/voice/call-tool-schema";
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

function nativeTools(call: VoiceCall): ToolSet {
  const { userId } = call;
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
        "Record that this number must never be called again. Use it as soon as the caller asks you to stop calling.",
      execute: async () => {
        if (!counterparty) {
          return { reason: "There is no number on this call.", saved: false };
        }
        if (!(await isDoNotCall(userId, counterparty))) {
          await addDoNotCall(userId, counterparty);
        }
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
  const tools: ToolSet = { ...apps, ...nativeTools(call) };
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
  call: VoiceCall
): Promise<CallToolDefinition[]> {
  return callToolDefinitions(await callTools(call));
}

// Runs one function the agent asked for, using this call's tool set.
export async function runCallTool(
  call: VoiceCall,
  name: string,
  rawArguments: string
): Promise<string> {
  return runTool(await callTools(call), call.id, name, rawArguments);
}
