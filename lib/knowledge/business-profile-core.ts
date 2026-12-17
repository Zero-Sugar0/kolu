import type { BusinessFacts } from "@/lib/voice/business";
import { chunkText } from "./documents";

// The business settings (name, description, address, hours, website, policies)
// are copied into the knowledge base, so knowledgeSearch can find them. The
// copies are rebuilt whenever the settings change.
export const PROFILE_TITLE = "Business settings";

function field(label: string, value: string): string {
  const text = value.trim();
  return text ? `${label}: ${text}` : "";
}

export function profileText(facts: BusinessFacts): string {
  const policies = facts.policies.trim();
  return [
    field("Business name", facts.name),
    field("What the business does", facts.description),
    field("Address", facts.address),
    field("Working hours", facts.hours),
    field("Website", facts.domain),
    policies ? `Policies, prices and FAQs:\n${policies}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function profileEntries(
  facts: BusinessFacts
): { title: string; content: string }[] {
  const text = profileText(facts);
  if (!text) {
    return [];
  }
  const chunks = chunkText(text);
  return chunks.map((content, index) => ({
    content,
    title:
      chunks.length === 1
        ? PROFILE_TITLE
        : `${PROFILE_TITLE} (${index + 1} of ${chunks.length})`,
  }));
}
