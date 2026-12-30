// Seeded memory files for every business. Pure, so onboarding and tests can
// compare a file against its default without touching the database.

export type DefaultMemoryFile = {
  content: string;
  description: string;
  name: string;
};

export const ONBOARDING_MEMORY_MARKER = "<!-- yed:onboarding -->";

export const DEFAULT_MEMORY_FILES: DefaultMemoryFile[] = [
  {
    content:
      "# Instructions\n\n- Be proactive: suggest the next useful step and follow up on open tasks.\n- Keep answers concise. Give a candid view when a plan has a problem.\n- Never invent figures, customers, deadlines or records.\n- Confirm with the user before anything that spends money.\n- Set a timer to check back on long-running work.",
    description:
      "How Yed should work with this user. Edit it when the user sets a preference.",
    name: "instructions",
  },
  {
    content: "# Profile\n\nNothing recorded yet.",
    description:
      "Who the owner is and how to reach the business. Onboarding fills this while it is still the default.",
    name: "profile",
  },
  {
    content: "# Notes\n",
    description:
      "Dated log of finished work and follow-ups. Append a line after significant work.",
    name: "notes",
  },
  {
    content:
      "# Business\n\nNothing recorded yet. Policies, prices, hours, and FAQ answers live in the knowledge base.",
    description:
      "What the company sells, offerings, and locations. Hours and policies stay in the knowledge base.",
    name: "business",
  },
  {
    content: "# Brand voice\n\nNothing recorded yet.",
    description:
      "Tone, languages, words to use or avoid, and sign-offs for customer and team messages.",
    name: "brand-voice",
  },
  {
    content: "# Team\n\nNothing recorded yet.",
    description: "People, roles, and who handles what.",
    name: "team",
  },
  {
    content: "# Goals\n\nNothing recorded yet.",
    description: "Current targets and priorities.",
    name: "goals",
  },
  {
    content:
      "# Customer notes\n\nSegments and recurring patterns only. Individual customer records belong in a CRM, not here.",
    description:
      "Customer segments and recurring patterns. Not a record for one person.",
    name: "customers-notes",
  },
];

export const DEFAULT_MEMORY_FILE_NAMES = DEFAULT_MEMORY_FILES.map(
  (file) => file.name
);

export function defaultMemoryFile(name: string): DefaultMemoryFile | undefined {
  return DEFAULT_MEMORY_FILES.find((file) => file.name === name);
}

export function isSeededMemoryContent(name: string, content: string): boolean {
  const seeded = defaultMemoryFile(name);
  return Boolean(seeded && content.trim() === seeded.content.trim());
}

export function isOnboardingMemoryContent(content: string): boolean {
  return content.includes(ONBOARDING_MEMORY_MARKER);
}

// Onboarding may fill a file only while it is still the seeded default, or
// while the last write was onboarding itself. Agent or owner edits stay.
export function canOnboardingFillMemoryFile(
  name: string,
  content: string | undefined
): boolean {
  if (content === undefined) {
    return true;
  }
  return (
    isSeededMemoryContent(name, content) || isOnboardingMemoryContent(content)
  );
}
