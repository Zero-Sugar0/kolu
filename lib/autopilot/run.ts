import { externalAgentTools } from "@/lib/ai/tools/agent-toolkit";
import "server-only";

import { generateText, stepCountIs, type ToolSet } from "ai";
import { eq } from "drizzle-orm";
import { loadAgentContext } from "@/lib/ai/agent-context";
import { AUTOPILOT_MAX_STEPS } from "@/lib/ai/budgets";
import {
  capHandoffNote,
  inspectLoop,
  stallStopWhen,
} from "@/lib/ai/loop-guard";
import { unattendedModelId } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { createAutopilotCycleTools } from "@/lib/ai/tools/autopilot-cycle";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createForgeTools } from "@/lib/ai/tools/forge";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createReachTools } from "@/lib/ai/tools/reach";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { budgetDecision, estimateCostCents } from "@/lib/autopilot/budget";
import { type CycleState, nextStage } from "@/lib/autopilot/cycle";
import {
  type AutopilotKind,
  buildWatchPrompt,
  isWatchKind,
} from "@/lib/autopilot/kinds";
import { gateAutopilotSends } from "@/lib/autopilot/pre-send";
import { buildStagePrompt, type LeadStage } from "@/lib/autopilot/prompts";
import { contactDecision, type LeadStatus } from "@/lib/autopilot/rules";
import { normalizeSources } from "@/lib/autopilot/sources";
import {
  addSpend,
  claimLease,
  leadsForCycle,
  loadAutopilotStatuses,
  markAutopilotRun,
  releaseLease,
  setAutopilotStatus,
} from "@/lib/autopilot/store";
import { ensureDefaultMemoryFiles } from "@/lib/business/memory-files";
import { getUserTimeZone } from "@/lib/business/store";
import { localDay, zoneOrUtc } from "@/lib/dashboard/zone";
import { db } from "@/lib/db/queries";
import { autopilot } from "@/lib/db/schema";
import { checkSafety } from "@/lib/decisions/safety-guard";
import { withRoutedSkill } from "@/lib/decisions/skill-router";
import { createDocumentFileTools } from "@/lib/files/document-tools";
import {
  describeRecentApprovalDecisions,
  listRecentDecidedApprovals,
} from "@/lib/missions/store";
import { notifyOwnerNow } from "@/lib/owner/notify";
import { gateBackgroundTools } from "@/lib/policy/gate";
import { skillInstructions } from "@/lib/skills/catalog";

// One cycle of an autopilot. It refuses to run without a budget, or once the budget is used up. The
// model is called for one stage (or one watch), and the cost is added to what has been spent. The
// model call, the tools and the notifier can be given in, so the cycle can be tested without them.

const CYCLE_BASE = `You are the autopilot for a business. You work toward its goal on its behalf, one stage at a time.
You do the stage you are given, fully, then stop. Record every lead you find, every score, every status
and every message you send, so the next cycle knows where things stand. Never invent a fact about a
lead or the business. If a step cannot be done, say so in your report and leave it for the next cycle.`;

async function cycleInstructions(userId: string, recentDecisions = "") {
  return [
    CYCLE_BASE,
    await loadAgentContext(userId),
    skillInstructions(),
    recentDecisions,
  ]
    .filter((part) => part.length > 0)
    .join("\n\n");
}

function profileSources(
  profile: Record<string, unknown> | undefined
): string[] {
  const value = profile?.sources;
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export type ModelCall = (args: {
  instructions: string;
  prompt: string;
  stopWhen:
    | ReturnType<typeof stepCountIs>
    | Array<ReturnType<typeof stepCountIs> | ReturnType<typeof stallStopWhen>>;
  tools: ToolSet;
}) => Promise<{
  text: string;
  usage?: { inputTokens?: number; outputTokens?: number };
}>;

export type CycleOptions = {
  autopilotId: string;
  generate?: ModelCall;
  now: Date;
  notify?: (userId: string, text: string) => Promise<unknown>;
  tools?: ToolSet;
  userId: string;
};

const defaultModelCall: ModelCall = async ({
  instructions,
  prompt,
  stopWhen,
  tools,
}) => {
  const result = await generateText({
    instructions,
    model: getLanguageModel(unattendedModelId()),
    prompt,
    repairToolCall: repairInvalidToolInput,
    stopWhen,
    tools,
  });
  return {
    text: capHandoffNote({
      inspection: inspectLoop({
        maxSteps: AUTOPILOT_MAX_STEPS,
        steps: result.steps,
      }),
      surface: "autopilot",
      text: result.text,
    }),
    usage: result.usage,
  };
};

// Every kind gets the full toolset. What a watch may do is set by its instructions (see kinds.ts).
export async function cycleTools(
  userId: string,
  autopilotId: string,
  timeZone: string,
  userRequest?: string | null
): Promise<ToolSet> {
  const tools = {
    ...createBusinessTools(userId, timeZone),
    ...createMemoryFileTools(userId),
    ...createKnowledgeTools(userId),
    ...(await getAppsAgentTools(userId)),
    ...createReachTools(userId),
    ...createForgeTools({ userId }),
    ...externalAgentTools(userId),
    ...createDocumentFileTools({ userId }),
    ...createAutopilotCycleTools(userId, autopilotId),
    ...skillTools,
  } as ToolSet;
  const contacted = gateAutopilotSends(tools, userId);
  return gateBackgroundTools(contacted, {
    chatId: null,
    surface: "autopilot",
    userId,
    userRequest,
  });
}

// One cycle at a time per autopilot. The lease lasts longer than any cycle, and is released when the
// cycle ends, including when it fails.
const LEASE_MS = 15 * 60 * 1000;

export async function runAutopilotCycle(options: CycleOptions) {
  const token = await claimLease(
    options.userId,
    options.autopilotId,
    new Date(),
    new Date(Date.now() + LEASE_MS)
  );
  if (!token) {
    return {
      ran: false as const,
      why: "This autopilot is already running, or it was not found.",
    };
  }
  try {
    return await runCycle(options);
  } finally {
    await releaseLease(options.userId, options.autopilotId, token);
  }
}

async function runCycle(options: CycleOptions) {
  const { autopilotId, now, userId } = options;
  const generate = options.generate ?? defaultModelCall;
  const notify =
    options.notify ??
    ((recipientId: string, message: string) =>
      notifyOwnerNow({ text: message, userId: recipientId }));

  const [status] = await loadAutopilotStatuses(userId, autopilotId);
  if (!status) {
    return { ran: false as const, why: "No autopilot has that id." };
  }
  if (status.status !== "active") {
    return {
      ran: false as const,
      why: "This autopilot is not active.",
    };
  }
  const budget = budgetDecision({
    budgetCents: status.budgetCents,
    spentCents: status.spentCents,
  });
  if (!budget.allowed) {
    return { ran: false as const, why: budget.reason };
  }
  const [row] = await db
    .select({
      channels: autopilot.channels,
      deadline: autopilot.deadline,
      profile: autopilot.profile,
    })
    .from(autopilot)
    .where(eq(autopilot.id, autopilotId))
    .limit(1);
  // The business's day and deadline are the owner's local dates, not UTC's.
  const zone = zoneOrUtc(await getUserTimeZone(userId));
  await ensureDefaultMemoryFiles(userId);
  const recentDecisions = describeRecentApprovalDecisions(
    await listRecentDecidedApprovals(userId)
  );
  const tools =
    options.tools ?? (await cycleTools(userId, autopilotId, zone, status.goal));
  const today = localDay(now, zone);

  if (isWatchKind(status.kind)) {
    const watchPrompt = buildWatchPrompt(
      status.kind as Exclude<AutopilotKind, "leads">,
      {
        goal: status.goal,
        previousReport: status.lastReport,
        profile: row?.profile ?? {},
        sources: normalizeSources(profileSources(row?.profile)),
        today,
      }
    );
    const { text, usage } = await generate({
      instructions: await withRoutedSkill(
        await cycleInstructions(userId, recentDecisions),
        watchPrompt,
        {
          userId,
        }
      ),
      prompt: watchPrompt,
      stopWhen: [stepCountIs(AUTOPILOT_MAX_STEPS), stallStopWhen()],
      tools,
    });
    await addSpend(userId, autopilotId, estimateCostCents(usage));
    await markAutopilotRun(userId, autopilotId, now, text);
    return {
      ran: true as const,
      report: text,
      stage: "watch",
      why: "Scheduled watch.",
    };
  }

  const leads = await leadsForCycle(userId, autopilotId);
  const state: CycleState = {
    contactable: leads.filter(
      (lead) =>
        lead.status === "qualified" &&
        contactDecision({
          channelAddress: lead.email,
          lastSentAt: null,
          now,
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
  const decision = nextStage(status, state, now);
  if (!decision.stage) {
    if (status.status === "active" && status.remaining === 0) {
      await setAutopilotStatus(userId, autopilotId, "completed");
      await notify(
        userId,
        `Goal reached: "${status.name}" has ${status.target} won. The autopilot is complete.`
      );
    }
    return { ran: false as const, why: decision.why };
  }

  const stagePrompt = buildStagePrompt(decision.stage as LeadStage, {
    channels: row?.channels ?? [],
    deadline: row?.deadline ? localDay(row.deadline, zone) : null,
    goal: status.goal,
    profile: row?.profile ?? {},
    remaining: status.remaining,
    sources: normalizeSources(profileSources(row?.profile)),
    target: status.target,
    today,
  });
  const leadSafety = await checkSafety(stagePrompt, { userId });
  if (leadSafety.blocked) {
    return {
      ran: false as const,
      why: "Lead content failed the injection guard.",
    };
  }
  const { text, usage } = await generate({
    instructions: await withRoutedSkill(
      await cycleInstructions(userId, recentDecisions),
      stagePrompt,
      {
        userId,
      }
    ),
    prompt: stagePrompt,
    stopWhen: [stepCountIs(AUTOPILOT_MAX_STEPS), stallStopWhen()],
    tools,
  });
  await addSpend(userId, autopilotId, estimateCostCents(usage));
  await markAutopilotRun(userId, autopilotId, now, text);
  return {
    ran: true as const,
    report: text,
    stage: decision.stage,
    why: decision.why,
  };
}
