// The status of an autopilot, worked out from its leads and messages. One calculation feeds the chat
// card, the dashboard and the workbook tab, so they never disagree. Pure, so it is tested.

import { goalProgress, nextCheckAt } from "@/lib/autopilot/rules";

export type StatusLead = {
  company: string | null;
  id: string;
  name: string;
  score: number;
  status: string;
  title: string | null;
};

export type StatusTouch = {
  leadId: string;
  replyAt: Date | null;
  sentAt: Date;
};

export type AutopilotStatus = {
  budgetCents: number;
  spentCents: number;
  kind: string;
  lastReport: string | null;
  counts: {
    contacted: number;
    doNotContact: number;
    found: number;
    notInterested: number;
    qualified: number;
    replied: number;
    waiting: number;
    won: number;
  };
  goal: string;
  id: string;
  name: string;
  nextChecks: { at: string; leadName: string }[];
  progress: number;
  remaining: number;
  replies: number;
  sent: number;
  status: string;
  target: number;
  topLeads: {
    company: string | null;
    name: string;
    score: number;
    status: string;
    title: string | null;
  }[];
};

// Works out the counts, the progress, the messages sent, the replies, and the next checks due.
export function summarizeAutopilot(input: {
  autopilot: {
    budgetCents: number;
    spentCents: number;
    kind: string;
    lastReport: string | null;
    goal: string;
    id: string;
    name: string;
    status: string;
    target: number;
  };
  leads: StatusLead[];
  now: Date;
  touches: StatusTouch[];
}): AutopilotStatus {
  const { autopilot, leads, touches } = input;
  const byStatus = (status: string) =>
    leads.filter((lead) => lead.status === status).length;
  const won = byStatus("won");

  // A message is "waiting" when it has not had a reply and the lead has not moved on.
  const leadTouches = new Map<string, StatusTouch[]>();
  for (const touch of touches) {
    leadTouches.set(touch.leadId, [
      ...(leadTouches.get(touch.leadId) ?? []),
      touch,
    ]);
  }
  const names = new Map(leads.map((lead) => [lead.id, lead.name]));
  const nextChecks: { at: string; leadName: string }[] = [];
  let waiting = 0;
  for (const [leadId, list] of leadTouches) {
    const ordered = [...list].sort(
      (a, b) => a.sentAt.getTime() - b.sentAt.getTime()
    );
    const last = ordered.at(-1);
    if (!last || last.replyAt) {
      continue;
    }
    waiting += 1;
    const due = nextCheckAt(last.sentAt, ordered.length - 1);
    if (due) {
      nextChecks.push({
        at: due.toISOString(),
        leadName: names.get(leadId) ?? "Lead",
      });
    }
  }
  nextChecks.sort((a, b) => a.at.localeCompare(b.at));

  const progress =
    autopilot.target > 0
      ? Math.min(100, Math.round((won / autopilot.target) * 100))
      : 0;
  return {
    budgetCents: autopilot.budgetCents,
    counts: {
      contacted: byStatus("contacted"),
      doNotContact: byStatus("do_not_contact"),
      found: leads.length,
      notInterested: byStatus("not_interested"),
      qualified: byStatus("qualified"),
      replied: byStatus("replied"),
      waiting,
      won,
    },
    goal: autopilot.goal,
    id: autopilot.id,
    kind: autopilot.kind,
    lastReport: autopilot.lastReport,
    name: autopilot.name,
    nextChecks: nextChecks.slice(0, 5),
    progress,
    remaining: goalProgress(autopilot.target, won).remaining,
    replies: touches.filter((touch) => touch.replyAt).length,
    sent: touches.length,
    spentCents: autopilot.spentCents,
    status: autopilot.status,
    target: autopilot.target,
    topLeads: [...leads]
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((lead) => ({
        company: lead.company,
        name: lead.name,
        score: lead.score,
        status: lead.status,
        title: lead.title,
      })),
  };
}
