// Pure rules for the lead loop: how a lead is recognised again, whether it may be contacted, when to
// check back, and how well it fits the profile. No database or network here, so every rule is tested.

export type LeadRecord = {
  company?: string | null;
  domain?: string | null;
  email?: string | null;
  name: string;
};

export type LeadStatus =
  | "new"
  | "enriched"
  | "scored"
  | "qualified"
  | "contacted"
  | "replied"
  | "not_interested"
  | "bounced"
  | "do_not_contact"
  | "won";

// The key that says "this is the same person". An email is the strongest; then the company's domain
// with the name; then the name with the company. Case and punctuation are ignored.
export function normalise(text: string | null | undefined): string {
  return (text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function leadKey(lead: LeadRecord): string {
  const email = (lead.email ?? "").trim().toLowerCase();
  if (email.includes("@")) {
    return `email:${email}`;
  }
  const [domain = ""] = (lead.domain ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/");
  const name = normalise(lead.name);
  if (domain && name) {
    return `domain:${domain}|${name}`;
  }
  return `company:${normalise(lead.company)}|${name}`;
}

export const MAX_TOUCHES = 3;
export const MIN_DAYS_BETWEEN_TOUCHES = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

// Whether a lead may be contacted now, and why not if it may not. A lead that has replied is handed
// to the owner, not chased by the loop.
export function contactDecision(input: {
  channelAddress: string | null;
  lastSentAt: Date | null;
  now: Date;
  status: LeadStatus;
  touches: number;
}): { allowed: boolean; reason: string } {
  const blocked: Partial<Record<LeadStatus, string>> = {
    bounced: "The address bounced.",
    do_not_contact: "The lead asked not to be contacted.",
    not_interested: "The lead said they are not interested.",
    replied: "The lead replied. The owner takes this one from here.",
    won: "This lead is already a customer.",
  };
  const stop = blocked[input.status];
  if (stop) {
    return { allowed: false, reason: stop };
  }
  if (!input.channelAddress) {
    return {
      allowed: false,
      reason: "There is no address to contact on this channel.",
    };
  }
  if (input.touches >= MAX_TOUCHES) {
    return {
      allowed: false,
      reason: `Already contacted ${MAX_TOUCHES} times, which is the limit.`,
    };
  }
  if (
    input.lastSentAt &&
    input.now.getTime() - input.lastSentAt.getTime() <
      MIN_DAYS_BETWEEN_TOUCHES * DAY_MS
  ) {
    return {
      allowed: false,
      reason: `Wait ${MIN_DAYS_BETWEEN_TOUCHES} days between messages.`,
    };
  }
  return { allowed: true, reason: "Ready to contact." };
}

// When to look for a reply after each message: one day, then three, then a week later.
export const CHECK_OFFSETS_DAYS = [1, 3, 7] as const;

export function nextCheckAt(sentAt: Date, checksDone: number): Date | null {
  const offset = CHECK_OFFSETS_DAYS[checksDone];
  return offset === undefined
    ? null
    : new Date(sentAt.getTime() + offset * DAY_MS);
}

export type LeadFit = {
  industry?: string | null;
  location?: string | null;
  recentSignal?: boolean;
  seniority?: string | null;
  size?: number | null;
  title?: string | null;
};

export type Profile = {
  industries?: string[];
  locations?: string[];
  seniorities?: string[];
  sizeMax?: number;
  sizeMin?: number;
  titles?: string[];
};

// How well a lead fits the profile, 0 to 100, with the reasons. Each part has a fixed weight so the
// score can be explained to the owner.
export function scoreLead(
  profile: Profile,
  lead: LeadFit
): { reasons: string[]; score: number } {
  const reasons: string[] = [];
  let score = 0;
  const has = (list: string[] | undefined, value: string | null | undefined) =>
    !!value &&
    (list ?? []).some((item) => normalise(value).includes(normalise(item)));

  if (has(profile.titles, lead.title)) {
    score += 30;
    reasons.push("Title matches");
  }
  if (has(profile.seniorities, lead.seniority)) {
    score += 15;
    reasons.push("Seniority matches");
  }
  if (has(profile.industries, lead.industry)) {
    score += 20;
    reasons.push("Industry matches");
  }
  if (
    lead.size !== null &&
    lead.size !== undefined &&
    (profile.sizeMin === undefined || lead.size >= profile.sizeMin) &&
    (profile.sizeMax === undefined || lead.size <= profile.sizeMax)
  ) {
    score += 15;
    reasons.push("Company size fits");
  }
  if (has(profile.locations, lead.location)) {
    score += 10;
    reasons.push("Location matches");
  }
  if (lead.recentSignal) {
    score += 10;
    reasons.push("Recent buying signal");
  }
  return { reasons, score: Math.min(100, score) };
}

export function goalProgress(
  target: number,
  won: number
): { done: boolean; remaining: number } {
  const remaining = Math.max(0, target - won);
  return { done: remaining === 0, remaining };
}

// The score a lead needs to be qualified. Below it the lead is kept as scored: it is not contacted,
// and it is not scored again.
export const QUALIFY_SCORE = 60;

export function statusForScore(score: number): "qualified" | "scored" {
  return score >= QUALIFY_SCORE ? "qualified" : "scored";
}
