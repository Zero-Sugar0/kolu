import { billingRefusalFrom } from "@/lib/billing/chat-refusal";
// Turns a model call error into a sentence the chat can show. Shared by the
// legacy route and the durable workflow, so both report the same reasons.

export function formatModelError(error: unknown, modelName: string) {
  const detail = error instanceof Error ? error.message : String(error);
  const billing = billingRefusalFrom(detail);
  if (billing) {
    return billing.message;
  }
  if (
    detail.includes(
      "AI Gateway requires a valid credit card on file to service requests"
    )
  ) {
    return "AI Gateway requires a valid credit card on file to service requests. Please visit https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai%3Fmodal%3Dadd-credit-card to add a card and unlock your free credits.";
  }

  if (detail.includes("Free tier users do not have access to this model")) {
    return `${modelName} requires AI Gateway credits. Switch to a free-tier model or add credits.`;
  }

  if (isContextTooLong(detail)) {
    return "This chat has grown too long for the model to read. Start a new chat to keep going.";
  }

  return `${modelName} couldn't respond. Please try again or choose another model.`;
}

// Providers report an overlong prompt in several ways. Any of them means the
// chat no longer fits the model's context.
function isContextTooLong(detail: string) {
  const text = detail.toLowerCase();
  return (
    text.includes("context length") ||
    text.includes("context window") ||
    text.includes("maximum context") ||
    text.includes("prompt is too long") ||
    text.includes("too many tokens") ||
    text.includes("context_length_exceeded")
  );
}
