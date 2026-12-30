import { sourceInstruction } from "@/lib/autopilot/sources";

// Stage prompts for the lead loop. Each stage tells the agent what to do, in what order, which source
// to use first, when to stop, and what to report. The agent chooses the exact endpoints by searching
// the catalogue by job, so the prompts name jobs, not vendors.

export const LEAD_STAGES = [
  "discover",
  "enrich",
  "score",
  "outreach",
  "check_replies",
  "adapt",
] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export type StageContext = {
  channels: string[];
  sources: string[];
  deadline: string | null;
  goal: string;
  profile: Record<string, unknown>;
  remaining: number;
  target: number;
  today: string;
};

const SOURCES = `Sources, in order of preference:
1. Reach and Forge: search the catalogue by job (people search, company search, email finding, verification, funding, hiring, job changes). Check each tool's price before you run it, and take the cheapest source that can answer.
2. The business's own tools: its content (offer, pricing, past wins) and its inbox, calendar and sheets. Use these for anything specific to the business.
3. Composio: the business's connected apps, for sending and reading messages on its own accounts.
Record the source of every field you keep.`;

const STAGE_PROMPTS: Record<LeadStage, string> = {
  adapt: `Decide what to do next, given what has happened so far, and propose it to the owner.
Steps:
  1. Compare the replies with the messages sent. Note what worked: the signal, the title, the opening line.
  2. If fewer than one lead in ten has replied and the list is exhausted, propose a wider search or a new angle.
  3. If the target is still short, propose the next discovery run with the changes.
  4. If the target is reached, say so, and propose closing the autopilot.
Write the proposal for the owner. Do not change the profile or the messages without the owner's go-ahead.
Report: what worked, what did not, and the one next step you recommend.`,

  check_replies: `Read the business's inbox for replies to messages the autopilot sent, and record what happened.
Steps:
  1. Read new messages in the connected inbox from the addresses we contacted.
  2. Match each reply to its lead and message by address and subject.
  3. Record the reply and its time. Mark the lead: replied, not interested, or do not contact if they asked to stop.
  4. For a lead that has not replied, leave it, and let the schedule check again later.
Never reply to a lead on the owner's behalf in this stage. A reply is handed to the owner.
Report: replies found, their status, and the leads still waiting.`,
  discover: `Find people who fit the target profile. Stop when you have enough candidates for the next stage.
Steps:
  1. Turn the profile into searches by job: titles, seniority, industry, company size, location.
  2. Run the free people and company searches first. They cost nothing and show who exists.
  3. Keep only candidates who fit the profile. Drop anyone already in the lead store, using the lead key.
  4. Record each new candidate with its name, title, company, domain, source and any signal you found.
Stop when the candidates you hold would cover the remaining target, with a margin of about one half.
Report: how many candidates you found, how many were new, and the searches you used.`,

  enrich: `Add the contact details each candidate needs before it can be contacted.
Steps:
  1. For each new candidate, find a work email and check it is deliverable. Verify before you use it.
  2. Find the company's domain, size, industry and location if they are missing.
  3. If the email cannot be verified, mark the candidate as needing another source, and do not contact it.
  4. Look for buying signals in the last 90 days: funding, hiring for the role, a job change, a new site page.
Cheapest source first. Move to the next source only when the first returns nothing.
Report: enriched, unverifiable, and the signals found for each.`,

  outreach: `Write the first message to qualified leads, in the business's own voice. Sending follows the owner's approval mode: always ask waits; approve for me lets Jev decide after the critical blocklist; auto sends when the injection guard is clear and holds when that check is uncertain. If a send is queued, do not retry it. Do not send a
message to a lead the rules say not to contact.
Steps:
  1. Read the business's content (offer, pricing, recent wins) so the message is specific to the business.
  2. For each lead, write one short message that names the lead's situation and one thing the business does for it.
     Use the signal if there is one. Never invent a fact about the lead or the business.
  3. Send through the channel the business uses, from the channels list. Use Composio for the business's connected accounts.
  4. Record the message, the time it was sent and the provider's reference, so the reply can be matched later.
Limit: at most one message to a lead per three days, and never more than three in total.
Report: sent, skipped and why, and any send that failed.`,

  score: `Rank the enriched candidates against the profile, and mark who is ready to contact.
Steps:
  1. Score each candidate against the profile, with the reasons: title, seniority, industry, size, location, signal.
  2. Mark a candidate qualified when its score is at least 60 and it has a verified address.
  3. Keep the reasons with each score, so the owner can see why a lead was chosen.
Report: the qualified list, ranked, with the reasons for the top five.`,
};

export function buildStagePrompt(
  stage: LeadStage,
  context: StageContext
): string {
  return [
    `Autopilot stage: ${stage}. Today is ${context.today}.`,
    `Goal: ${context.goal}`,
    `Target: ${context.target} leads. Still needed: ${context.remaining}.${context.deadline ? ` Deadline: ${context.deadline}.` : ""}`,
    `Channels the business allows: ${context.channels.length > 0 ? context.channels.join(", ") : "none set"}.`,
    sourceInstruction(context.sources),
    `Target profile: ${JSON.stringify(context.profile)}`,
    "",
    STAGE_PROMPTS[stage],
    "",
    SOURCES,
  ].join("\n");
}
