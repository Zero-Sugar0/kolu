import "server-only";

import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";
import type { ToolSet } from "ai";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { MULTI_ACCOUNT_SESSION } from "@/lib/apps-accounts";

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
    return await session.tools();
  } catch (error) {
    console.error("[apps] Unable to create the user's Apps tool session", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {};
  }
}
