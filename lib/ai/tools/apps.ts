import "server-only";

import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";
import type { Tool, ToolSet } from "ai";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { MULTI_ACCOUNT_SESSION } from "@/lib/apps-accounts";
import { COMPOSIO_TOOL_CALLS_PER_MONTH } from "@/lib/billing/allowances";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { releaseMonthlyUnit, reserveMonthlyUnit } from "@/lib/usage/quota";

export const APP_CALL_REFUSAL =
  "The app calls included in this month's plan are used up, so this was not run. Nothing was charged. The owner can see app calls on the usage page.";
export const APP_NEEDS_PLAN =
  "Apps need an active plan, so this was not run. Choose a plan to use them.";

// Each app tool call takes one unit of the plan's monthly app calls, reserved before it runs.
// A call that does not run gives its unit back.
async function meterAppCalls(userId: string, tools: ToolSet): Promise<ToolSet> {
  const plan = await entitledPlanFor(userId);
  const limit = plan ? COMPOSIO_TOOL_CALLS_PER_MONTH[plan] : 0;
  const refusal = plan ? APP_CALL_REFUSAL : APP_NEEDS_PLAN;
  const metered: ToolSet = {};
  for (const [name, tool] of Object.entries(tools)) {
    const run = tool.execute;
    if (!run) {
      metered[name] = tool;
      continue;
    }
    metered[name] = {
      ...tool,
      execute: async (input: never, options: never) => {
        const reserved = await reserveMonthlyUnit({
          kind: "app_call",
          limit,
          refusal,
          userId,
        });
        if (!reserved.ok) {
          return { error: reserved.error };
        }
        try {
          return await run(input, options);
        } catch (error) {
          await releaseMonthlyUnit(reserved.id);
          throw error;
        }
      },
    } as Tool;
  }
  return metered;
}

// Tools for the user's connected apps. With appSlugs (a voice agent's apps),
// the tools are limited to those apps that the user is still connected to; an
// empty list gives no app tools.
export async function getAppsAgentTools(
  userId: string,
  appSlugs?: string[]
): Promise<ToolSet> {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey || appSlugs?.length === 0) {
    return {};
  }

  try {
    const composio = new Composio({
      apiKey,
      provider: new VercelProvider(),
    });
    let session: Awaited<ReturnType<typeof composio.create>>;
    if (appSlugs) {
      const connected = await getConnectedToolkitSlugs(userId);
      const toolkits = appSlugs.filter((slug) => connected.has(slug));
      if (toolkits.length === 0) {
        return {};
      }
      session = await composio.create(userId, {
        multiAccount: MULTI_ACCOUNT_SESSION,
        toolkits,
      });
    } else {
      session = await composio.create(userId, {
        multiAccount: MULTI_ACCOUNT_SESSION,
      });
    }
    return await meterAppCalls(userId, await session.tools());
  } catch (error) {
    console.error("[apps] Unable to create the user's Apps tool session", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {};
  }
}
