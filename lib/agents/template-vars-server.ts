import "server-only";

import type { AgentTemplateVariables } from "@/lib/agents/template-variables";
import { getUserById } from "@/lib/db/queries";
import { getBusinessFacts } from "@/lib/voice/store";

// The names spoken greetings fill in: Settings → Business, then the owner's
// account name.
export async function loadAgentTemplateVariables(
  userId: string
): Promise<AgentTemplateVariables> {
  const [business, user] = await Promise.all([
    getBusinessFacts(userId),
    getUserById(userId),
  ]);
  return {
    businessName: business.name,
    ownerName: user?.name ?? "",
  };
}
