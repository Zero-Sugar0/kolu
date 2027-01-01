import { deterministicUuid } from "@/lib/workflows/ids";

// One chat message per Forge call, so a QStash retry cannot post the result twice.
export function forgePollMessageId(callId: string): string {
  return deterministicUuid(`forge-poll:${callId}`);
}
