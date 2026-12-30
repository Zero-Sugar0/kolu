import "server-only";

import { loadAgentTemplateVariables } from "@/lib/agents/template-vars-server";
import type { VoiceAgent } from "@/lib/db/schema";
import type { BusinessFacts } from "@/lib/voice/business";
import { getBusinessFacts } from "@/lib/voice/store";

// The agent with the owner's business profile, which every prompt reads from. Used by
// calls and by the in-browser talk test, so both read the same configuration.
export async function withBusiness(
  agent: VoiceAgent,
  userId: string
): Promise<VoiceAgent & { business: BusinessFacts; ownerName: string }> {
  const [business, variables] = await Promise.all([
    getBusinessFacts(userId),
    loadAgentTemplateVariables(userId),
  ]);
  return {
    ...agent,
    business,
    ownerName: variables.ownerName?.trim() ?? "",
  };
}
