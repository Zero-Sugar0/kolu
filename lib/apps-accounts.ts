// Rules for connecting more than one account to the same app, such as a work and a
// personal Gmail. Pure, so the rules can be tested without calling Composio.

// Most accounts one person can connect to a single app.
export const MAX_ACCOUNTS_PER_APP = 5;

export const MAX_ACCOUNT_LABEL_LENGTH = 40;

// Used by every Composio session that can reach a connected app, so the connect
// flow and the agent's tools see the same accounts. With more than one account for
// an app, the agent must name which one it is using. It never picks one silently.
export const MULTI_ACCOUNT_SESSION = {
  enable: true,
  maxAccountsPerToolkit: MAX_ACCOUNTS_PER_APP,
  requireExplicitSelection: true,
} as const;

export type ConnectedAccountSummary = {
  id: string;
  // The owner's own name for the account, or Composio's generated name when none was given.
  label: string;
  // True when the owner named it, so the page can show it as their choice.
  named: boolean;
};

function isControlCharacter(char: string): boolean {
  const code = char.charCodeAt(0);
  return code < 32 || code === 127;
}

// Trims and tidies a label. Returns undefined for a blank label, which means "let
// Composio name it". Throws for a label that is too long or contains control
// characters, so the caller can show the reason.
export function cleanAccountLabel(input: unknown): string | undefined {
  if (input === undefined || input === null) {
    return;
  }
  if (typeof input !== "string") {
    throw new Error("Account names must be text.");
  }
  const label = input.replace(/\s+/g, " ").trim();
  if (label === "") {
    return;
  }
  if (label.length > MAX_ACCOUNT_LABEL_LENGTH) {
    throw new Error(
      `Account names can be up to ${MAX_ACCOUNT_LABEL_LENGTH} characters.`
    );
  }
  if ([...label].some((char) => isControlCharacter(char))) {
    throw new Error("Account names cannot contain control characters.");
  }
  return label;
}

// Two names clash when they match ignoring case, so "Work" and "work" are one name.
export function isLabelTaken(existing: string[], candidate: string): boolean {
  const wanted = candidate.toLocaleLowerCase();
  return existing.some((label) => label.toLocaleLowerCase() === wanted);
}

// The name shown for an account: the owner's alias, then Composio's generated word,
// then the end of the account id as a last resort.
export function accountDisplayName(account: {
  alias?: string | null;
  id: string;
  wordId?: string | null;
}): { label: string; named: boolean } {
  const alias = account.alias?.trim();
  if (alias) {
    return { label: alias, named: true };
  }
  const word = account.wordId?.trim();
  if (word) {
    return { label: word, named: false };
  }
  return { label: `Account ${account.id.slice(-4)}`, named: false };
}
