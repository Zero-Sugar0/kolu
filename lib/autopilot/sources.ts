// The sources a goal may use to find and check information. A goal can use only the sources it allows,
// and the prompts name only those. Channels (where outreach is sent) are a separate list.

export const AUTOPILOT_SOURCES = [
  {
    description:
      "Verified work emails, phone numbers and contact details for people.",
    id: "enrichment",
    label: "Contact enrichment",
  },
  {
    description: "Company size, industry, location, funding and technology.",
    id: "company",
    label: "Company details",
  },
  {
    description:
      "Search and find people by title, seniority, company and location.",
    id: "people",
    label: "People and job search",
  },
  {
    description: "Keyword volume, rankings, backlinks and domain authority.",
    id: "seo",
    label: "SEO and search data",
  },
  {
    description:
      "Ads competitors run, and buying signals such as hiring and funding.",
    id: "signals",
    label: "Ads and buying signals",
  },
] as const;

export type AutopilotSource = (typeof AUTOPILOT_SOURCES)[number]["id"];

export const DEFAULT_SOURCES: AutopilotSource[] = [
  "enrichment",
  "company",
  "people",
];

const KNOWN = new Set<string>(AUTOPILOT_SOURCES.map((source) => source.id));

// Keeps only the sources that exist, in the order they are listed, with no repeats.
export function normalizeSources(
  input: readonly string[] | undefined | null
): AutopilotSource[] {
  const wanted = new Set((input ?? []).filter((item) => KNOWN.has(item)));
  return AUTOPILOT_SOURCES.map((source) => source.id).filter((id) =>
    wanted.has(id)
  );
}

export function sourceLabel(id: string): string {
  return AUTOPILOT_SOURCES.find((source) => source.id === id)?.label ?? id;
}

// The instruction the prompts carry: which sources may be used, and that no others may.
export function sourceInstruction(sources: readonly string[]): string {
  const allowed = normalizeSources(sources);
  if (allowed.length === 0) {
    return "Sources: none of the external sources are allowed for this goal. Use only the business's own content and connected accounts.";
  }
  return `Sources this goal may use: ${allowed.map(sourceLabel).join(", ")}. Use only these, and do not use any other external source.`;
}
