import "server-only";

import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";
import type { ToolSet } from "ai";

export async function getAppsAgentTools(userId: string): Promise<ToolSet> {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    return {};
  }

  try {
    const composio = new Composio({
      apiKey,
      provider: new VercelProvider(),
    });
    const session = await composio.create(userId);
    return await session.tools();
  } catch (error) {
    console.error("[apps] Unable to create the user's Apps tool session", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {};
  }
}
