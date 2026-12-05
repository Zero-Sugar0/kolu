import "server-only";

import { generateText, stepCountIs, type ToolSet, tool } from "ai";
import { z } from "zod";
import { getLanguageModel } from "@/lib/ai/providers";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import type { Mission, MissionEvent } from "@/lib/db/schema";
import {
  autonomyFor,
  checkQuota,
  classifyToolName,
  type MissionAction,
  parseMissionRules,
} from "@/lib/missions/rules";
import {
  countContacts,
  countSendsSince,
  createApproval,
  recordMissionEvent,
} from "@/lib/missions/store";

// Model used to plan each cycle. Same default the meeting agent uses.
export const MISSION_MODEL_ID = "openai/gpt-6-luna";

export type CycleResult = {
  approvalIds: string[];
  done: boolean;
  summary: string;
};

function startOfToday() {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

function contactFrom(input: unknown): string | null {
  if (!input || typeof input !== "object") {
    return null;
  }
  const record = input as Record<string, unknown>;
  const value = record.to ?? record.recipient ?? record.email ?? record.channel;
  return typeof value === "string" ? value.slice(0, 200) : null;
}

function describeHistory(events: MissionEvent[]) {
  return events
    .slice(0, 15)
    .reverse()
    .map((event) => `- [${event.kind}] ${event.summary.slice(0, 240)}`)
    .join("\n");
}

// Plans one cycle. The model may call the owner's connected app tools. Each
// call passes a gate: reads run, outbound actions wait for approval, payments
// are refused, and quotas are checked before anything is sent.
export async function planCycle({
  cycle,
  events,
  mission,
}: {
  cycle: number;
  events: MissionEvent[];
  mission: Mission;
}): Promise<CycleResult> {
  const rules = parseMissionRules(mission.rules);
  const approvalIds: string[] = [];
  let done = false;
  let doneSummary = "";

  const gate = async (
    name: string,
    action: MissionAction,
    input: unknown,
    run: () => Promise<unknown>
  ): Promise<unknown> => {
    if (action === "pay") {
      await recordMissionEvent({
        kind: "blocked",
        missionId: mission.id,
        summary: `Refused ${name}: payments are never done by Kolu alone.`,
      });
      return { error: "Refused. Payments need the owner to do them directly." };
    }

    const [sendsToday, contactsSoFar] = await Promise.all([
      countSendsSince(mission.id, startOfToday()),
      countContacts(mission.id),
    ]);
    const quota = checkQuota(action, { contactsSoFar, sendsToday }, rules);
    if (!quota.allowed) {
      await recordMissionEvent({
        kind: "blocked",
        missionId: mission.id,
        summary: quota.reason,
      });
      return { error: quota.reason };
    }

    const autonomy = autonomyFor(action, rules);
    if (autonomy === "auto") {
      const output = await run();
      if (action !== "research") {
        await recordMissionEvent({
          data: { contact: contactFrom(input), toolName: name },
          kind: "sent",
          missionId: mission.id,
          summary: `Ran ${name}.`,
        });
      }
      return output;
    }

    const contact = contactFrom(input);
    const approval = await createApproval({
      action,
      missionId: mission.id,
      payload: { contact, input, toolName: name },
      summary: `${name}${contact ? ` to ${contact}` : ""}`,
      userId: mission.userId,
    });
    approvalIds.push(approval.id);
    return {
      approvalId: approval.id,
      note: "Queued for the owner's approval. Do not retry this action.",
      status: "queued_for_approval",
    };
  };

  const appTools = await getAppsAgentTools(mission.userId);
  const gatedTools: ToolSet = {};
  for (const [name, definition] of Object.entries(appTools)) {
    const original = definition as ToolSet[string] & {
      execute?: (input: unknown, options: unknown) => Promise<unknown>;
    };
    const action = classifyToolName(name);
    gatedTools[name] = {
      ...original,
      execute: (input: unknown, options: unknown) =>
        gate(name, action, input, () => {
          if (!original.execute) {
            return Promise.resolve({ error: "This tool cannot run." });
          }
          return Promise.resolve(original.execute(input, options));
        }),
    } as ToolSet[string];
  }

  const result = await generateText({
    model: getLanguageModel(MISSION_MODEL_ID),
    prompt: [
      `Cycle ${cycle}.`,
      "Recent history on this mission:",
      describeHistory(events) || "- (none yet)",
      "Decide the next useful steps and take them with the tools.",
    ].join("\n"),
    stopWhen: stepCountIs(12),
    system: [
      "You are Kolu, working on a mission for its owner.",
      `Goal: ${mission.goal}`,
      `Limits: at most ${rules.maxSendsPerDay} outbound sends a day and ${rules.maxContacts} contacts in total.`,
      "Read-only tools run now. Actions that send or commit anything are queued for the owner's approval. Tell the owner what you queued, and do not retry a queued action.",
      "Call missionNote for progress worth keeping. Call missionDone only when the goal is fully achieved, with a short summary.",
      "Never invent facts about people, prices or commitments. Keep each cycle focused on the next steps.",
    ].join("\n"),
    tools: {
      ...gatedTools,
      missionDone: tool({
        description:
          "Call once the goal is fully achieved. Ends the mission with the summary.",
        execute: ({ summary }) => {
          done = true;
          doneSummary = summary;
          return { ok: true };
        },
        inputSchema: z.object({ summary: z.string().min(1).max(2000) }),
      }),
      missionNote: tool({
        description: "Record a progress note on the mission timeline.",
        execute: async ({ note }) => {
          await recordMissionEvent({
            kind: "note",
            missionId: mission.id,
            summary: note,
          });
          return { ok: true };
        },
        inputSchema: z.object({ note: z.string().min(1).max(1000) }),
      }),
    },
  });

  const finalSummary = done ? doneSummary : result.text.trim().slice(0, 1500);
  return { approvalIds, done, summary: finalSummary };
}
