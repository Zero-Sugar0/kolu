import { checkSafety } from "@/lib/decisions/safety-guard";

export const INBOUND_INJECTION_REFUSAL =
  "I could not act on that message. It looked like an attempt to override my instructions.";

export function inboundUserText(
  parts: readonly { text?: unknown; type?: unknown }[] | undefined
): string {
  if (!parts) {
    return "";
  }
  return parts
    .flatMap((part) =>
      part.type === "text" && typeof part.text === "string" ? [part.text] : []
    )
    .join("\n")
    .trim();
}

// Web chat uses the same inbound injection check as channels. A blocked
// message is refused. An uncertain check is not a hard block on its own.
export async function inboundChatSafety(input: {
  chatId?: string | null;
  text: string;
  userId: string;
}): Promise<{ blocked: boolean; refusal: string | null }> {
  const safety = await checkSafety(input.text, {
    chatId: input.chatId,
    userId: input.userId,
  });
  if (safety.blocked) {
    return { blocked: true, refusal: INBOUND_INJECTION_REFUSAL };
  }
  return { blocked: false, refusal: null };
}
