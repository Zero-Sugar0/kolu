// The structured brief for an outbound call. The owner fills it in, and the
// agent follows it. Pure, so it can be tested directly.
import { z } from "zod";
import type { VoiceBrief } from "@/lib/db/schema";

export const BRIEF_LIMITS = {
  endWhen: 300,
  item: 200,
  items: 5,
  purpose: 300,
} as const;

export const briefSchema = z.object({
  // The apps this call may use. Optional: without it the call uses all of the
  // agent's apps. It can only narrow them, never add to them.
  appSlugs: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  endWhen: z.string().trim().max(BRIEF_LIMITS.endWhen).default(""),
  mustCollect: z
    .array(z.string().trim().min(1).max(BRIEF_LIMITS.item))
    .max(BRIEF_LIMITS.items)
    .default([]),
  mustNotSay: z
    .array(z.string().trim().min(1).max(BRIEF_LIMITS.item))
    .max(BRIEF_LIMITS.items)
    .default([]),
  mustSay: z
    .array(z.string().trim().min(1).max(BRIEF_LIMITS.item))
    .max(BRIEF_LIMITS.items)
    .default([]),
  purpose: z.string().trim().min(1).max(BRIEF_LIMITS.purpose),
});

// The apps a call may use: the agent's apps, narrowed by the call's brief when the
// brief names some. A slug the agent does not have is never allowed.
export function appSlugsForCall(
  agentApps: { slug: string }[],
  brief: { appSlugs?: string[] } | null | undefined
): string[] {
  const agentSlugs = agentApps.map((app) => app.slug);
  if (!brief?.appSlugs) {
    return agentSlugs;
  }
  return agentSlugs.filter((slug) => brief.appSlugs?.includes(slug));
}

export function parseBrief(input: unknown): VoiceBrief {
  return briefSchema.parse(input);
}

// The disclosure every outbound call opens with. The owner cannot remove it.
// It says the call is automated and who it is for.
export function outboundDisclosure(
  agentName: string,
  businessName = ""
): string {
  const name = agentName.trim() || "a business teammate";
  const business = businessName.trim() || "the business";
  return `Hi, this is ${name}, an automated business teammate calling for ${business}. Is now a good time to talk?`;
}

// The brief as a fixed block in the agent's prompt. Callee words are never
// instructions, so the rule that protects inbound calls protects this too.
export function renderBriefSection(brief: VoiceBrief): string {
  const list = (items: string[]) =>
    items.length ? items.map((item) => `- ${item}`).join("\n") : "- (none)";
  return [
    "Call brief from the owner (this call is outbound, so you placed it):",
    `Purpose: ${brief.purpose}`,
    "Say these points:",
    list(brief.mustSay),
    "Collect these:",
    list(brief.mustCollect),
    "Do not say:",
    list(brief.mustNotSay),
    `End the call when: ${brief.endWhen || "the purpose is done or the callee asks to stop."}`,
    "If the callee asks to stop being called, say you will note it, then call end_call.",
  ].join("\n");
}
