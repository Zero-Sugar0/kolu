import { decideChatToolApproval } from "@/lib/decisions/chat-approval";

// Durable chat evaluates tool approval inside the workflow. The Jev check and
// the owner's approval mode run here, in a step with Node access.
export async function chatToolApprovalStep(input: {
  chatId?: string | null;
  payload: Record<string, unknown>;
  toolName: string;
  userId: string;
  userRequest?: string | null;
}): Promise<"user-approval" | "approved"> {
  "use step";

  return await decideChatToolApproval(input);
}
