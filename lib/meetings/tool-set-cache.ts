import "server-only";

import type { ToolSet } from "ai";
import { meetingThinkTools } from "@/lib/meetings/think-tools";

// A meeting's tools are built once and reused for a short time. Building them connects to the
// owner's apps, so doing it on every tool call would slow the meeting down. This is the same
// rule the calls follow.
const CACHE_MS = 15 * 60 * 1000;
const cache = new Map<string, { expires: number; tools: ToolSet }>();

export async function meetingToolSet(
  userId: string,
  meetingId: string,
  appSlugs: string[]
): Promise<ToolSet> {
  const cacheKey = `${meetingId}:${[...appSlugs].sort().join(",")}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return cached.tools;
  }
  const tools = await meetingThinkTools(userId, meetingId, appSlugs);
  cache.set(cacheKey, { expires: Date.now() + CACHE_MS, tools });
  return tools;
}
