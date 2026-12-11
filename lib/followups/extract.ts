import "server-only";

import { generateObject } from "ai";
import { and, eq } from "drizzle-orm";
import { loadAgentContext } from "@/lib/ai/agent-context";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { db } from "@/lib/db/queries";
import { meeting, voiceCall } from "@/lib/db/schema";
import { type FollowupPlan, followupPlanSchema } from "@/lib/followups/plan";
import type { FollowupSource } from "@/lib/followups/rules";

// Long conversations are cut to their end, where the decisions and next steps are
// usually agreed.
const MAX_TRANSCRIPT_CHARS = 30_000;

export const FOLLOWUP_INSTRUCTIONS = `You turn a finished meeting or phone call into a follow-up plan for the business owner.

Rules:
- Use only what was actually said. Never invent a name, date, amount, decision or commitment.
- Fill owner and dueAt only when the conversation states them. Otherwise use null.
- Use "task" for something the owner or the team must do. Use "mission" for work that runs over several days, such as checking each part of a deal. Use "calendar" for a meeting or deadline with a stated date and time. Use "outside_contact" for anything that must be sent to, or said to, someone outside the business.
- For outside_contact, write a short draft and set channel to "call" or "message". You never send it. The owner approves it first.
- Create no item for small talk. Create nothing when nothing needs doing.
- At most 10 items. Keep titles short and plain.
- Summary: two or three plain sentences on what was agreed.`;

function clip(text: string): string {
  return text.length > MAX_TRANSCRIPT_CHARS
    ? text.slice(text.length - MAX_TRANSCRIPT_CHARS)
    : text;
}

// The conversation as plain text, with the business context and what kind of interaction it is.
export async function readInteraction(
  userId: string,
  source: FollowupSource
): Promise<{ transcript: string; what: string } | null> {
  if (source.kind === "meeting") {
    const [row] = await db
      .select({
        participants: meeting.participants,
        transcript: meeting.transcript,
      })
      .from(meeting)
      .where(and(eq(meeting.id, source.id), eq(meeting.userId, userId)))
      .limit(1);
    if (!row || !Array.isArray(row.transcript) || row.transcript.length === 0) {
      return null;
    }
    const lines = row.transcript.map((line) => `${line.speaker}: ${line.text}`);
    return {
      transcript: clip(lines.join("\n")),
      what: "A meeting that has just ended.",
    };
  }

  const [row] = await db
    .select({
      purpose: voiceCall.purpose,
      transcript: voiceCall.transcript,
    })
    .from(voiceCall)
    .where(and(eq(voiceCall.id, source.id), eq(voiceCall.userId, userId)))
    .limit(1);
  if (!row || row.transcript.length === 0) {
    return null;
  }
  const lines = row.transcript.map(
    (turn) => `${turn.role === "assistant" ? "Yed" : "Caller"}: ${turn.text}`
  );
  return {
    transcript: clip(lines.join("\n")),
    what: `A phone call that has just ended.${row.purpose ? ` Purpose: ${row.purpose}.` : ""}`,
  };
}

// Asks the model for the plan. Returns null when there is nothing to plan.
export async function planInteractionFollowup(
  userId: string,
  source: FollowupSource
): Promise<FollowupPlan | null> {
  const interaction = await readInteraction(userId, source);
  if (!interaction) {
    return null;
  }
  const context = await loadAgentContext(userId, new Date());
  const { object } = await generateObject({
    model: getLanguageModel(DEFAULT_CHAT_MODEL),
    prompt: `${interaction.what}\n\nConversation:\n${interaction.transcript}`,
    schema: followupPlanSchema,
    system: `${FOLLOWUP_INSTRUCTIONS}\n\n${context}`,
  });
  return followupPlanSchema.parse(object);
}
