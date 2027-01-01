import type { MissionAction } from "@/lib/missions/rules";

// Hard-coded critical actions. No model score can skip human approval for these
// when the owner chose Approve for me.

const MONEY =
  /PAY|PAYMENT|CHARGE|TRANSFER|WITHDRAW|PURCHASE|CHECKOUT|BUY|REFUND|BILLING|INVOICE|PAYOUT|PRICE|PRICING|SUBSCRIPTION/i;
const DELETE = /DELETE|REMOVE|DESTROY|TRASH|PURGE|ARCHIVE_ALL|CANCEL_ALL/i;
const AUTH =
  /PASSWORD|PERMISSION|OAUTH|AUTHORIZE|REVOKE|ROLE|ACL|API[_-]?KEY|CREDENTIAL|ACCOUNT[_-]?CHANGE/i;
// MFA and 2FA are hex-adjacent tokens. Match them only as separate tokens so a
// UUID or other identifier that happens to contain "2fa" is not treated as auth.
const AUTH_FACTOR = /(?<![0-9A-Z])(?:MFA|2FA)(?![0-9A-Z])/i;
const LEGAL = /CONTRACT|LEGAL|COMMIT[_-]?TERMS|SIGN[_-]?AGREEMENT|NDA|LIEN/i;

export type CriticalCheckInput = {
  action?: MissionAction | string | null;
  name: string;
  payload?: unknown;
};

function haystack(input: CriticalCheckInput): string {
  return `${input.name} ${JSON.stringify(input.payload ?? {})}`;
}

export function isCriticalAction(input: CriticalCheckInput): boolean {
  if (input.action === "pay" || input.action === "delete") {
    return true;
  }
  const text = haystack(input);
  return (
    MONEY.test(text) ||
    DELETE.test(text) ||
    AUTH.test(text) ||
    AUTH_FACTOR.test(text) ||
    LEGAL.test(text)
  );
}

export function criticalReason(input: CriticalCheckInput): string | null {
  if (!isCriticalAction(input)) {
    return null;
  }
  if (input.action === "delete" || DELETE.test(haystack(input))) {
    return "Deletions and removals always wait for the owner.";
  }
  if (input.action === "pay" || MONEY.test(haystack(input))) {
    return "Money, refunds, billing, and pricing always wait for the owner.";
  }
  if (AUTH.test(haystack(input)) || AUTH_FACTOR.test(haystack(input))) {
    return "Auth, permission, and account changes always wait for the owner.";
  }
  return "Contracts and legal commitments always wait for the owner.";
}
