// Replaces greeting and prompt placeholders with the owner's business profile.
// Safe to import from the browser. Spoken text must never keep a raw token.

export type AgentTemplateVariables = {
  businessName?: string | null;
  ownerName?: string | null;
};

const BUSINESS_TOKEN =
  /\{\{\s*business_name\s*\}\}|\[\s*(?:business|company|clinic|firm|practice|store|restaurant)\s+name\s*\]/gi;
const OWNER_TOKEN =
  /\{\{\s*owner_name\s*\}\}|\[\s*(?:your|owner)\s+name\s*\]/gi;
const BUSINESS_EMPTY =
  /(?:\s+(?:from|at|with))?\s*(?:\{\{\s*business_name\s*\}\}|\[\s*(?:business|company|clinic|firm|practice|store|restaurant)\s+name\s*\])(?:'s)?/gi;
const OWNER_EMPTY =
  /(?:\s+(?:from|at|with))?\s*(?:\{\{\s*owner_name\s*\}\}|\[\s*(?:your|owner)\s+name\s*\])(?:'s)?/gi;
const SPACE_BEFORE_PUNCT = /\s+([,.;:!?])/g;
const MULTI_SPACE = /\s+/g;
const BUSINESS_TOKEN_TEST =
  /\{\{\s*business_name\s*\}\}|\[\s*(?:business|company|clinic|firm|practice|store|restaurant)\s+name\s*\]/i;
const OWNER_TOKEN_TEST =
  /\{\{\s*owner_name\s*\}\}|\[\s*(?:your|owner)\s+name\s*\]/i;

function tidySpoken(text: string): string {
  return text
    .replace(MULTI_SPACE, " ")
    .replace(SPACE_BEFORE_PUNCT, "$1")
    .replace(/^[,.;:!?]\s*/, "")
    .trim();
}

function fillToken(
  text: string,
  filled: RegExp,
  empty: RegExp,
  value: string
): string {
  if (value) {
    return text.replace(filled, value);
  }
  return text.replace(empty, " ");
}

export function resolveAgentTemplateVariables(
  text: string,
  variables: AgentTemplateVariables = {}
): string {
  const businessName = variables.businessName?.trim() ?? "";
  const ownerName = variables.ownerName?.trim() ?? "";
  const withBusiness = fillToken(
    text,
    BUSINESS_TOKEN,
    BUSINESS_EMPTY,
    businessName
  );
  const withOwner = fillToken(
    withBusiness,
    OWNER_TOKEN,
    OWNER_EMPTY,
    ownerName
  );
  return tidySpoken(withOwner);
}

export function greetingHasTemplateVariable(text: string): boolean {
  return BUSINESS_TOKEN_TEST.test(text) || OWNER_TOKEN_TEST.test(text);
}
