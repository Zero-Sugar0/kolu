import "server-only";

import { generateText, stepCountIs, type ToolSet } from "ai";
import { eq } from "drizzle-orm";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createAutopilotCycleTools } from "@/lib/ai/tools/autopilot-cycle";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createForgeTools } from "@/lib/ai/tools/forge";
import { createReachTools } from "@/lib/ai/tools/reach";
import { type CycleState, nextStage } from "@/lib/autopilot/cycle";
import {
  type AutopilotKind,
  buildWatchPrompt,
  isWatchKind,
} from "@/lib/autopilot/kinds";
import { buildStagePrompt, type LeadStage } from "@/lib/autopilot/prompts";
import { contactDecision, type LeadStatus } from "@/lib/autopilot/rules";
import {
  leadsForCycle,
  loadAutopilotStatuses,
  markAutopilotRun,
} from "@/lib/autopilot/store";
import { db } from "@/lib/db/queries";
import { autopilot } from "@/lib/db/schema";

// One cycle of an autopilot: decide the stage from the record, run the model for that stage only, and
// record the result. The model sees the business's own tools, its connected apps, Reach and Forge, and
// the autopilot's record tools. It never sees a tool outside that list.

const CYCLE_INSTRUCTIONS = `You are the autopilot for a business. You work toward its goal on its behalf, one stage at a time.
You do the stage you are given, fully, then stop. Record every lead you find, every score, every status
and every message you send, so the next cycle knows where things stand. Never invent a fact about a
lead or the business. If a step cannot be done, say so in your report and leave it for the next cycle.`;

async function cycleTools(
  userId: string,
  autopilotId: string,
  timeZone: string
): Promise<ToolSet> {
  const business = createBusinessTools(userId, timeZone);
  return {
    ...business,
    ...(await getAppsAgentTools(userId)),
    ...createReachTools(userId),
    ...createForgeTools({ userId }),
    ...createAutopilotCycleTools(userId, autopilotId),
  } as ToolSet;
}

// Runs one cycle. Returns what was decided and what the model reported, or why nothing ran.
export async function runAutopilotCycle(input: {
  autopilotId: string;
  now: Date;
  userId: string;
}) {
  const [status] = await loadAutopilotStatuses(input.userId, input.autopilotId);
  if (!status) {
    return { ran: false as const, why: "No autopilot has that id." };
  }
  const [row] = await db
    .select({
      channels: autopilot.channels,
      deadline: autopilot.deadline,
      profile: autopilot.profile,
    })
    .from(autopilot)
    .where(eq(autopilot.id, input.autopilotId))
    .limit(1);
  const leads = await leadsForCycle(input.userId, input.autopilotId);

  if (isWatchKind(status.kind)) {
    const { text } = await generateText({
      instructions: CYCLE_INSTRUCTIONS,
      model: getLanguageModel(DEFAULT_CHAT_MODEL),
      prompt: buildWatchPrompt(status.kind as Exclude<AutopilotKind, "leads">, {
        goal: status.goal,
        profile: row?.profile ?? {},
        today: input.now.toISOString().slice(0, 10),
      }),
      repairToolCall: repairInvalidToolInput,
      stopWhen: stepCountIs(15),
      tools: await cycleTools(input.userId, input.autopilotId, "UTC"),
    });
    await markAutopilotRun(input.userId, input.autopilotId, input.now, text);
    return {
      ran: true as const,
      report: text,
      stage: "watch",
      why: "Scheduled watch.",
    };
  }

  const state: CycleState = {
    contactable: leads.filter(
      (lead) =>
        lead.status === "qualified" &&
        contactDecision({
          channelAddress: lead.email,
          lastSentAt: null,
          now: input.now,
          status: lead.status as LeadStatus,
          touches: 0,
        }).allowed
    ).length,
    unenriched: leads.filter((lead) => lead.status === "new" && !lead.email)
      .length,
    unscored: leads.filter(
      (lead) =>
        lead.status === "enriched" || (lead.status === "new" && !!lead.email)
    ).length,
  };
  const decision = nextStage(status, state, input.now);
  if (!decision.stage) {
    return { ran: false as const, why: decision.why };
  }

  const prompt = buildStagePrompt(decision.stage as LeadStage, {
    channels: row?.channels ?? [],
    deadline: row?.deadline ? row.deadline.toISOString().slice(0, 10) : null,
    goal: status.goal,
    profile: row?.profile ?? {},
    remaining: status.remaining,
    target: status.target,
    today: input.now.toISOString().slice(0, 10),
  });
  const { text } = await generateText({
    instructions: CYCLE_INSTRUCTIONS,
    model: getLanguageModel(DEFAULT_CHAT_MODEL),
    prompt,
    repairToolCall: repairInvalidToolInput,
    stopWhen: stepCountIs(15),
    tools: await cycleTools(input.userId, input.autopilotId, "UTC"),
  });
  await markAutopilotRun(input.userId, input.autopilotId, input.now);
  return {
    ran: true as const,
    report: text,
    stage: decision.stage,
    why: decision.why,
  };
}
