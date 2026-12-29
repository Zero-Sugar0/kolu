// Deterministic spoken introduction for a meeting. Pure, so join paths and
// tests can share the same wording.

import { resolveAgentTemplateVariables } from "@/lib/agents/template-variables";

export type MeetingGreetingInput = {
  agentGreeting?: string | null;
  agentName?: string | null;
  businessName?: string | null;
  ownerName?: string | null;
  purpose?: string | null;
};

const DEFAULT_AGENT_NAME = "Yed";
const URL_PATTERN = /https?:\/\/\S+|www\.\S+/gi;
const TEMPLATE_TOKEN_PATTERN = /\{\{[^}]+\}\}|\[[^\]]+\]/g;
const NEWLINE_PATTERN = /[\r\n]+/g;
const MULTI_SPACE = /\s+/g;
const EMAIL_PATTERN = /@/;

// Saved agents that still hold a starting-template greeting should use the
// plain introduction. Stored rows are left unchanged.
export const LEGACY_MEETING_TEMPLATE_GREETINGS = [
  "Hi from {{business_name}}. I'm here to help work through the support issue. I'll check the account and keep the next steps clear.",
  "Hi from {{business_name}}. I'm here to help you get set up. We'll go one step at a time and turn anything outstanding into a clear task.",
  "Hi from {{business_name}}. I'll keep the decisions and next steps organised. I'll confirm each commitment before I write it down.",
  "Hi from {{business_name}}. I'll help keep this conversation focused on your goals, constraints, and the next step.",
  "Hi from {{business_name}}. I'll help keep this kickoff organised and turn what we agree into a clear first plan.",
  "Hi from {{business_name}}. I'll help organise the interview feedback and the hiring team's next step.",
  "Hi from {{business_name}}. I'll keep this standup on blockers, owners, and the next steps.",
  "Hi from {{business_name}}. I'll keep this leadership meeting on priorities, blockers, owners, and deadlines.",
  "Hi from {{business_name}}. I'll help run this review: results, risks, and the next commercial step.",
  "Hi from {{business_name}}. I'll capture the commercial terms, SLAs, and open redlines. I will not agree spend or terms in this meeting.",
  "Hi from {{business_name}}. I'll help with this renewal check-in: what's working, what's stuck, and what you need next.",
  "Hi from {{business_name}}. I'll help capture how you work today, where it breaks, and what a better outcome looks like.",
  "Hi from {{business_name}}. I'll distil the metrics, decisions, risks, and action items into a tight summary.",
] as const;

const LEGACY_GREETING_SET = new Set<string>(LEGACY_MEETING_TEMPLATE_GREETINGS);

export function spokenFragment(value: string | null | undefined): string {
  return (value ?? "")
    .replace(URL_PATTERN, " ")
    .replace(TEMPLATE_TOKEN_PATTERN, " ")
    .replace(NEWLINE_PATTERN, " ")
    .replace(MULTI_SPACE, " ")
    .trim();
}

export function ownerFirstName(ownerName: string | null | undefined): string {
  const cleaned = spokenFragment(ownerName);
  if (!cleaned || EMAIL_PATTERN.test(cleaned)) {
    return "";
  }
  return cleaned.split(" ")[0] ?? "";
}

export function isLegacyTemplateGreeting(
  greeting: string | null | undefined
): boolean {
  return LEGACY_GREETING_SET.has(greeting?.trim() ?? "");
}

function usableCustomGreeting(
  greeting: string | null | undefined,
  variables: { businessName?: string | null; ownerName?: string | null }
): string {
  const raw = greeting?.trim() ?? "";
  if (!raw || isLegacyTemplateGreeting(raw)) {
    return "";
  }
  return spokenFragment(resolveAgentTemplateVariables(raw, variables));
}

function introductionLine(input: {
  agentName: string;
  businessName: string;
  ownerFirstName: string;
}): string {
  if (input.ownerFirstName) {
    return `Hi everyone, I'm ${input.agentName}, ${input.ownerFirstName}'s assistant.`;
  }
  if (input.businessName) {
    return `Hi everyone, I'm ${input.agentName} from ${input.businessName}.`;
  }
  return `Hi everyone, I'm ${input.agentName}.`;
}

function topicSentence(input: {
  ownerFirstName: string;
  topic: string;
}): string {
  if (input.ownerFirstName) {
    return `I'm joining on ${input.ownerFirstName}'s behalf to discuss ${input.topic}.`;
  }
  return `I'm joining to discuss ${input.topic}.`;
}

export function meetingGreeting(input: MeetingGreetingInput): string {
  const agentName = spokenFragment(input.agentName) || DEFAULT_AGENT_NAME;
  const businessName = spokenFragment(input.businessName);
  const firstName = ownerFirstName(input.ownerName);
  const topic = spokenFragment(input.purpose);
  const intro = introductionLine({
    agentName,
    businessName,
    ownerFirstName: firstName,
  });

  if (topic) {
    return `${intro} ${topicSentence({ ownerFirstName: firstName, topic })}`;
  }

  const custom = usableCustomGreeting(input.agentGreeting, {
    businessName: input.businessName,
    ownerName: input.ownerName,
  });
  if (custom) {
    return custom;
  }
  return intro;
}

export function firstTurnIntroduction(greeting: string): string {
  return `You have not introduced yourself yet. After the first turn anyone speaks, whether or not they address you, say exactly: '${greeting}'. If that person asked you a direct question, answer it briefly after the introduction. Introduce yourself only once. Do not add a question to the introduction. This introduction overrides any stay-quiet rule.`;
}
