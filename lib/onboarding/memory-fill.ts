// Turns onboarding answers into the profile, business, and brand-voice memory
// files. Pure: the knowledge base stays the source of truth for policies,
// prices, and hours, so these files summarize and point at it.

import {
  isOnboardingMemoryContent,
  isSeededMemoryContent,
  ONBOARDING_MEMORY_MARKER,
} from "@/lib/business/memory-defaults";
import {
  COMMUNICATION_STYLE_TITLE,
  communicationStyleNote,
  type OwnerStyle,
} from "@/lib/onboarding/style";
import type { BusinessFacts } from "@/lib/voice/business";

export const ONBOARDING_MEMORY_FILES = [
  "profile",
  "business",
  "brand-voice",
] as const;

export type OnboardingMemoryFileName = (typeof ONBOARDING_MEMORY_FILES)[number];

export type OnboardingMemoryInput = {
  facts: Pick<
    BusinessFacts,
    | "address"
    | "currency"
    | "description"
    | "domain"
    | "hours"
    | "industry"
    | "name"
  >;
  notes?: string;
  ownerName?: string;
  style?: OwnerStyle;
  timeZone?: string;
};

const OFFERING_LINE =
  /\b(sell|sells|offer|offers|offering|offerings|product|products|service|services|menu)\b/i;

function line(label: string, value: string | undefined): string {
  const text = value?.trim() ?? "";
  return text ? `- ${label}: ${text}` : "";
}

// A short offerings hint from pasted notes, only when a line clearly names
// what the business sells. The full notes stay in the knowledge base.
export function offeringsFromNotes(notes: string | undefined): string {
  const text = notes?.trim() ?? "";
  if (!text) {
    return "";
  }
  const hits = text
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && OFFERING_LINE.test(item))
    .slice(0, 4);
  if (hits.length === 0) {
    return "";
  }
  return hits.join(" ").slice(0, 400);
}

function withMarker(body: string): string {
  return `${ONBOARDING_MEMORY_MARKER}\n${body.trim()}\n`;
}

export function renderOnboardingMemoryFiles(
  input: OnboardingMemoryInput
): Record<OnboardingMemoryFileName, string | null> {
  const { facts } = input;
  const profileLines = [
    line("Owner", input.ownerName),
    line("Time zone", input.timeZone),
    line("Business", facts.name),
  ].filter(Boolean);
  const offerings = offeringsFromNotes(input.notes);
  const businessLines = [
    line("Name", facts.name),
    line("Industry", facts.industry),
    line("What it does", facts.description),
    line("Website", facts.domain),
    line("Address", facts.address),
    line("Currency", facts.currency),
    offerings ? `- Offerings noted at setup: ${offerings}` : "",
    facts.hours.trim()
      ? "- Hours: see the knowledge base (Business settings). Do not treat this file as the hours source."
      : "- Hours: not recorded yet. Save them in business settings so the knowledge base can answer.",
    "- Policies, prices, and FAQ answers: search the knowledge base. Do not copy them here.",
    input.notes?.trim()
      ? "- Setup notes: search the knowledge base for Onboarding notes."
      : "",
  ].filter(Boolean);
  const styleNote = input.style ? communicationStyleNote(input.style) : null;
  const brandLines = styleNote
    ? [
        styleNote,
        `- Full style note: knowledge base entry "${COMMUNICATION_STYLE_TITLE}".`,
      ]
    : [];
  const hasBusinessFact = Boolean(
    facts.name.trim() ||
      facts.industry.trim() ||
      facts.description.trim() ||
      facts.domain.trim() ||
      offerings
  );

  return {
    "brand-voice":
      brandLines.length > 0
        ? withMarker(`# Brand voice\n\n${brandLines.join("\n")}`)
        : null,
    business: hasBusinessFact
      ? withMarker(`# Business\n\n${businessLines.join("\n")}`)
      : null,
    profile:
      profileLines.length > 0
        ? withMarker(`# Profile\n\n${profileLines.join("\n")}`)
        : null,
  };
}

export function shouldWriteOnboardingMemoryFile(input: {
  content: string | undefined;
  mode: "backfill" | "save";
  name: string;
  next: string | null;
  previousOnboardingContent?: string | null;
}): boolean {
  if (!input.next) {
    return false;
  }
  if (input.content === undefined) {
    return true;
  }
  if (isSeededMemoryContent(input.name, input.content)) {
    return true;
  }
  if (input.mode === "backfill") {
    return false;
  }
  const previous = input.previousOnboardingContent?.trim() ?? "";
  return (
    isOnboardingMemoryContent(input.content) &&
    previous.length > 0 &&
    input.content.trim() === previous
  );
}
