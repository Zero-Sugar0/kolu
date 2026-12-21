import "server-only";

import type { ToolSet } from "ai";
import { CHUSKY_PURCHASE_TOOLS } from "@/lib/ai/tools/chuskybrowser/approval-rules";
import {
  CHUSKY_ENABLED,
  createChuskyTools,
} from "@/lib/ai/tools/chuskybrowser/for-user";
import { createForgeTools } from "@/lib/ai/tools/forge";
import { createRoutedForgeTools } from "@/lib/ai/tools/forge-routed";
import { createReachTools } from "@/lib/ai/tools/reach";
import { createSandboxTools } from "@/lib/ai/tools/sandbox";
import { forgeEnabled } from "@/lib/forge/sdk";
import { reachEnabled } from "@/lib/reach/sdk";

// The tools every owner-facing agent gets besides its own: the sandbox and
// Computer, the browser, and the Forge and Reach catalogs. Background agents
// (event runs, checks, timers, the channel bot, autopilot, subagents) have no
// one to approve a purchase, so the purchase tools are left out here. Chat
// keeps them, behind its own approval flow.
export function externalAgentTools(userId: string): ToolSet {
  const browser = CHUSKY_ENABLED() ? createChuskyTools(userId) : {};
  const purchases = new Set<string>(CHUSKY_PURCHASE_TOOLS);
  const browsing = Object.fromEntries(
    Object.entries(browser).filter(([name]) => !purchases.has(name))
  );
  return {
    ...createSandboxTools(userId),
    ...browsing,
    ...(forgeEnabled()
      ? { ...createForgeTools({ userId }), ...createRoutedForgeTools(userId) }
      : {}),
    ...(reachEnabled() ? createReachTools(userId) : {}),
  } as ToolSet;
}
