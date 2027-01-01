import "server-only";

import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";
import { type Tool, type ToolSet, tool } from "ai";
import { z } from "zod";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { MULTI_ACCOUNT_SESSION } from "@/lib/apps-accounts";
import { matchConnectedToolkitSlugs } from "@/lib/apps-slug";
import { COMPOSIO_TOOL_CALLS_PER_MONTH } from "@/lib/billing/allowances";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { APPS_SESSION_FAILURE, appErrorResult } from "@/lib/composio/errors";
import { stageComposioFiles } from "@/lib/composio/stage-files";
import {
  attachWriteVerification,
  batchWriteNames,
} from "@/lib/composio/verify-write";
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
  for (const [name, definition] of Object.entries(tools)) {
    const run = definition.execute;
    if (!run) {
      metered[name] = definition;
      continue;
    }
    metered[name] = {
      ...definition,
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
          const staged = await stageComposioFiles({
            payload: input,
            toolName: name,
            userId,
          });
          const result = await run(staged.input as never, options);
          const verified =
            name === "COMPOSIO_MULTI_EXECUTE_TOOL"
              ? (() => {
                  const writes = batchWriteNames(staged.input);
                  const writeName = writes.find((item) => item.length > 0);
                  return writeName
                    ? attachWriteVerification(writeName, result)
                    : result;
                })()
              : attachWriteVerification(name, result);
          return staged.fallbackNote
            ? attachFallbackNote(verified, staged.fallbackNote)
            : verified;
        } catch (error) {
          await releaseMonthlyUnit(reserved.id);
          return appErrorResult(error);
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
      const toolkits = matchConnectedToolkitSlugs(appSlugs, connected);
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
    return appsUnavailableTools();
  }
}

type AppSessionExecute = (
  toolName: string,
  input: Record<string, unknown>,
  options?: { account?: string }
) => Promise<{
  data?: unknown;
  error?: string | null;
  resultType: "completed" | "failed";
}>;

let appSessionExecuteForTests: AppSessionExecute | null = null;

export function setAppSessionExecuteForTests(
  execute: AppSessionExecute | null
) {
  appSessionExecuteForTests = execute;
}

// session.tools() returns only meta-tools. Direct sends run through
// session.execute, with the same app_call metering and write verification.
export async function executeAppTool(
  userId: string,
  toolName: string,
  input: Record<string, unknown>,
  options?: { account?: string }
): Promise<unknown> {
  const plan = await entitledPlanFor(userId);
  const limit = plan ? COMPOSIO_TOOL_CALLS_PER_MONTH[plan] : 0;
  const refusal = plan ? APP_CALL_REFUSAL : APP_NEEDS_PLAN;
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
    const staged = await stageComposioFiles({
      payload: input,
      toolName,
      userId,
    });
    const stagedInput = staged.input;
    const result = appSessionExecuteForTests
      ? await appSessionExecuteForTests(toolName, stagedInput, options)
      : await executeLiveAppTool(userId, toolName, stagedInput, options);
    if (result.resultType === "failed") {
      return {
        error:
          result.error?.trim() ||
          "The connected app reported that the action failed.",
      };
    }
    const verified = attachWriteVerification(toolName, result);
    return staged.fallbackNote
      ? attachFallbackNote(verified, staged.fallbackNote)
      : verified;
  } catch (error) {
    await releaseMonthlyUnit(reserved.id);
    throw error;
  }
}

function attachFallbackNote(result: unknown, note: string): unknown {
  if (result && typeof result === "object" && !Array.isArray(result)) {
    return { ...(result as Record<string, unknown>), fileNote: note };
  }
  return { fileNote: note, result };
}

async function executeLiveAppTool(
  userId: string,
  toolName: string,
  input: Record<string, unknown>,
  options?: { account?: string }
): Promise<{
  data?: unknown;
  error?: string | null;
  resultType: "completed" | "failed";
}> {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    return {
      error: "Connected apps are not available.",
      resultType: "failed",
    };
  }
  const composio = new Composio({
    apiKey,
    provider: new VercelProvider(),
  });
  const session = await composio.create(userId, {
    multiAccount: MULTI_ACCOUNT_SESSION,
  });
  const result = await session.execute(
    toolName,
    input,
    options?.account ? { account: options.account } : undefined
  );
  if (result.resultType === "completed") {
    return { data: result.data, error: result.error, resultType: "completed" };
  }
  return {
    data: result.data,
    error: result.error,
    resultType: "failed",
  };
}

function appsUnavailableTools(): ToolSet {
  return {
    COMPOSIO_SESSION_STATUS: tool({
      description:
        "Reports that connected apps could not be loaded. Call this if an app action is needed and no other Apps tools are available.",
      execute: () => ({
        error: APPS_SESSION_FAILURE,
        kind: "oauth",
        retryable: false,
      }),
      inputSchema: z.object({}),
    }),
  };
}
