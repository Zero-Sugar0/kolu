import { chatToolApprovalStep } from "@/lib/workflows/chat-approval-step";

// Durable chat evaluates tool approval inside the workflow. The caller passes
// every tool name on the turn so Composio and native writes use the same modes
// as the legacy purchase and call tools.
export function durableToolApprovalRules(
  userId: string,
  toolNames: string[] = [],
  chatId?: string | null,
  userRequest?: string | null
) {
  const names = [...new Set(toolNames)];
  return Object.fromEntries(
    names.map((toolName) => [
      toolName,
      (payload: Record<string, unknown>) =>
        chatToolApprovalStep({
          chatId,
          payload,
          toolName,
          userId,
          userRequest,
        }),
    ])
  );
}
