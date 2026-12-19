import { sourceInstruction } from "@/lib/autopilot/sources";

// The autopilot kinds. Leads runs the lead loop. Competitor, SEO and hiring are watches: each run
// looks at the market once, writes a report, and keeps the report for the owner. Pure, so the kinds
// and their prompts are tested.

export const AUTOPILOT_KINDS = [
  "leads",
  "competitor",
  "seo",
  "hiring",
] as const;
export type AutopilotKind = (typeof AUTOPILOT_KINDS)[number];

export const KIND_LABELS: Record<AutopilotKind, string> = {
  competitor: "Competitor watch",
  hiring: "Hiring intent",
  leads: "Lead generation",
  seo: "SEO watch",
};

export function isWatchKind(kind: string): boolean {
  return kind !== "leads";
}

const SOURCES = `Use these sources, in this order: the business's own content and connected accounts first;
then Reach and Forge, searched by job (competitor ads, page monitoring, rankings, job postings, funding,
headcount); then the open web. Record the source of every finding, and its date.`;

// A watch reads and reports. It has the business's tools, but it acts on the owner's behalf only
// through what the goal asks for, and never by sending a message or changing a record.
const WATCH_RULES = `Rules for this watch:
  - Read and research. Do not send a message, post, reply, book, pay or change a record in a connected
    account, a CRM or the business's data. If an action is needed, write it in the report as a
    recommendation for the owner to decide.
  - Spend only what the research needs. Prefer free sources, and check a price before a paid call.
  - Use the connected accounts and the business's own content first, as the sources line says.`;

const WATCH_PROMPTS: Record<Exclude<AutopilotKind, "leads">, string> = {
  competitor: `Watch the competitors the business names, and report what changed since the last run.
Steps:
  1. For each competitor, check its pricing, feature and changelog pages for changes.
  2. Find the ads each one is running now, and the keywords it bids on.
  3. Note any page that appeared or disappeared on its site, and any new product launch or hire.
  4. Rank the changes by how much they matter to the business, and say what the business could do about each.
Report: the changes, ranked, with the source and date for each. Say plainly when nothing has changed.`,

  hiring: `Find the companies showing hiring intent: those growing their teams, hiring for the roles the business sells to.
Steps:
  1. Search job postings for the roles in the target profile, in the target locations.
  2. Group the postings by company, and count the open roles per company.
  3. Check each company's recent funding, headcount growth and new hires in those roles.
  4. Keep the companies that fit the profile and show growth. Note the role and the date of each signal.
Report: the companies, ranked by how strong the signal is, each with the signals behind it.`,

  seo: `Watch the search position of the business's key pages and the keywords it cares about.
Steps:
  1. Check the rankings of the key keywords, and compare with the last run.
  2. Find keywords competitors rank for that the business does not, with their search volume.
  3. Check the backlinks gained and lost for the key pages.
  4. Note any page that dropped sharply, and what may have caused it.
Report: the biggest movements up and down, the keyword gaps worth taking, and one next action.`,
};

export function buildWatchPrompt(
  kind: Exclude<AutopilotKind, "leads">,
  context: {
    goal: string;
    previousReport?: string | null;
    profile: Record<string, unknown>;
    sources?: string[];
    today: string;
  }
): string {
  return [
    `Autopilot watch: ${KIND_LABELS[kind]}. Today is ${context.today}.`,
    `Goal: ${context.goal}`,
    `Profile: ${JSON.stringify(context.profile)}`,
    sourceInstruction(context.sources ?? []),
    context.previousReport
      ? `Last report, from the previous run:\n${context.previousReport}\nCompare with it. Lead the report with what is new, what has gone, and what has moved since then.`
      : "There is no previous report. This is the first run, so report the current state.",
    "",
    WATCH_PROMPTS[kind],
    "",
    WATCH_RULES,
    "",
    SOURCES,
  ].join("\n");
}
