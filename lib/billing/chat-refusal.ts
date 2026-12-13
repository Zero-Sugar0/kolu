import { getMessageByErrorCode } from "@/lib/errors";

// The chat refusals that come from billing. They are safe to show as they are, and
// they point the owner to billing. Client-safe: no server imports.
export const BILLING_CHAT_CODES = [
  "credits:chat",
  "plan:chat",
  "model:chat",
] as const;

export type BillingChatCode = (typeof BILLING_CHAT_CODES)[number];

export type BillingRefusal = { code: BillingChatCode; message: string };

// Recognises a billing refusal however it arrived: the JSON body of a refused request,
// the exact sentence the server sends, or the bare code from a reply that stopped
// part way through. Returns null for anything else.
export function billingRefusalFrom(raw: string): BillingRefusal | null {
  const text = raw.trim();
  for (const code of BILLING_CHAT_CODES) {
    const message = getMessageByErrorCode(code);
    if (text === message || text.includes(code)) {
      return { code, message };
    }
  }
  if (text.startsWith("{")) {
    try {
      const body = JSON.parse(text) as { code?: unknown; message?: unknown };
      const code = BILLING_CHAT_CODES.find((c) => c === body.code);
      if (code) {
        return { code, message: getMessageByErrorCode(code) };
      }
    } catch {
      return null;
    }
  }
  return null;
}
