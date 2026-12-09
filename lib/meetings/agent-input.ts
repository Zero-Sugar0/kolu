// Input rules and starting points for meeting agents. Pure, so they can be
// tested directly.
import { z } from "zod";
import { isMeetingModel, isMeetingVoice } from "@/lib/meetings/options";

export const meetingAgentInputSchema = z.object({
  aiModel: z
    .string()
    .refine(isMeetingModel, "Choose a supported brain for this agent"),
  apps: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        slug: z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/),
      })
    )
    .max(50)
    .default([]),
  audience: z.string().trim().max(1000).default(""),
  background: z.string().trim().max(6000).default(""),
  escalation: z.string().trim().max(1000).default(""),
  greeting: z.string().trim().max(500).default(""),
  mayDo: z.string().trim().max(2000).default(""),
  mayNotDo: z.string().trim().max(2000).default(""),
  name: z.string().trim().min(1, "Give the agent a name").max(120),
  role: z.string().trim().max(500).default(""),
  tone: z.string().trim().max(500).default(""),
  voiceModel: z
    .string()
    .refine(isMeetingVoice, "Choose a supported voice for this agent"),
});

export type MeetingAgentInput = z.infer<typeof meetingAgentInputSchema>;

export const MEETING_AGENT_TEMPLATES = [
  {
    audience: "Customers and the staff who support them.",
    background: "",
    escalation:
      "Stop and ask the owner before any refund, credit, or change to a customer's account.",
    greeting: "",
    id: "support",
    mayDo:
      "Look up the customer's account and recent activity in the apps you can use. Explain what is happening in plain words. Create a follow-up task for anything the owner must fix.",
    mayNotDo:
      "Promise refunds, credits, or delivery dates. Share another customer's details. Commit the business to a fix without the owner's agreement.",
    name: "Support agent",
    role: "Helps customers and the team work through support issues in meetings.",
    summary:
      "Checks accounts and tickets, explains issues, creates follow-ups.",
    tone: "Calm, clear and reassuring. Plain words, no jargon.",
  },
  {
    audience: "New team members and contractors getting set up.",
    background: "",
    escalation:
      "Stop and ask the owner before granting access to any system or changing a setting.",
    greeting: "",
    id: "onboarding",
    mayDo:
      "Walk new team members through how the business works. Answer questions from the business facts. Create tasks for the setup steps they agreed to.",
    mayNotDo:
      "Give access to systems or change settings. Make decisions on the owner's behalf.",
    name: "Onboarding guide",
    role: "Helps new people get set up and understand how the business works.",
    summary: "Explains the business and turns setup steps into tasks.",
    tone: "Friendly and patient. Explain one step at a time.",
  },
  {
    audience: "The people in the meeting, and the owner afterwards.",
    background: "",
    escalation:
      "Ask the owner when a decision, owner or deadline is unclear instead of guessing.",
    greeting: "",
    id: "follow-up",
    mayDo:
      "Capture decisions, owners and next steps from the discussion. Post the summary and links in the meeting chat. Create a task for each follow-up.",
    mayNotDo:
      "Invent decisions, owners, or deadlines that were not stated. Send messages to anyone outside the meeting without the owner's approval.",
    name: "Follow-up assistant",
    role: "Keeps the meeting's decisions and next steps organised.",
    summary: "Captures decisions, owners and next steps for the owner.",
    tone: "Brief and organised. Bullet points in the chat, short spoken summaries.",
  },
] as const;

export type MeetingAgentTemplate = (typeof MEETING_AGENT_TEMPLATES)[number];

export function meetingAgentTemplate(
  id: string
): MeetingAgentTemplate | undefined {
  return MEETING_AGENT_TEMPLATES.find((template) => template.id === id);
}
