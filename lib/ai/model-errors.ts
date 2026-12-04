// Turns a model call error into a sentence the chat can show. Shared by the
// legacy route and the durable workflow, so both report the same reasons.

export function formatModelError(error: unknown, modelName: string) {
  const detail = error instanceof Error ? error.message : String(error);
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

  return `${modelName} couldn't respond. Please try again or choose another model.`;
}
