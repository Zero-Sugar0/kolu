// The first message Yed receives when the owner finishes onboarding. It is
// written in the owner's voice, like a recipe prompt, so the owner sees what
// Yed was asked to do. Pure, so the browser and tests can import it.

export type FirstMessageInput = {
  // Display names of the apps the owner connected, in the order shown.
  apps: string[];
  // The business website host, such as example.com. Empty when not given.
  domain: string;
  // The required facts still empty, in form order. Yed asks for these with the questionnaire.
  missing?: string[];
};

const MAX_APPS_LISTED = 12;

function appsLine(apps: string[]): string {
  if (apps.length === 0) {
    return "I have not connected any apps yet, so skip app activity for now.";
  }
  const listed = apps.slice(0, MAX_APPS_LISTED).join(", ");
  const more =
    apps.length > MAX_APPS_LISTED
      ? ` and ${apps.length - MAX_APPS_LISTED} more`
      : "";
  return `Check recent activity in my connected apps: ${listed}${more}.`;
}

function websiteLine(domain: string): string {
  const host = domain.trim();
  if (!host) {
    return "I have not given you a website, so skip the website step.";
  }
  return `Read my website at https://${host}: the homepage, the About page and the Pricing page. Note what the business offers and how it describes itself.`;
}

// Step 6: the missing required facts go to the questionnaire, so the owner answers with choices, not in prose.
function missingLine(missing: string[]): string {
  if (missing.length === 0) {
    return "6. Then ask me up to 5 questions you need answered. I can answer now, skip them, or come back to them later.";
  }
  return `6. Use askQuestionnaire to ask me, in one questionnaire, the required facts still missing: ${missing.join(", ")}. Offer choices where they fit. Then ask up to 5 more questions you need answered, in the same questionnaire if you can.`;
}

export function buildFirstMessage(input: FirstMessageInput): string {
  return [
    "Hi Yed, I just finished setting up. Please get started.",
    "",
    `1. ${appsLine(input.apps)}`,
    "2. Read my business settings and the knowledge base, so you know what I have already shared.",
    `3. ${websiteLine(input.domain)}`,
    "4. Save 3 to 7 facts about my business and how I want you to work, as memories.",
    "5. Summarize what you learned, read the saved facts back to me, and ask whether they are right.",
    missingLine(input.missing ?? []),
  ].join("\n");
}
