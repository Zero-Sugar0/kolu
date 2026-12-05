// Maps Twilio's call statuses to Kolu's. Pure, so it can be tested directly.
import type { VoiceCall } from "@/lib/db/schema";

export type KoluCallStatus = VoiceCall["status"];

// The statuses after which a call is over. Nothing changes a call once it is
// in one of these.
export const TERMINAL_STATUSES: KoluCallStatus[] = [
  "completed",
  "failed",
  "no_answer",
  "busy",
];

export function isTerminal(status: string): boolean {
  return (TERMINAL_STATUSES as string[]).includes(status);
}

// Returns null for an in-between status (ringing, answered) and for anything
// unknown. Those do not end the call, so they change nothing.
export function mapTwilioStatus(
  twilioStatus: string
): { endedReason: string; status: KoluCallStatus } | null {
  switch (twilioStatus) {
    case "completed":
      return { endedReason: "completed", status: "completed" };
    case "no-answer":
      return { endedReason: "no answer", status: "no_answer" };
    case "busy":
      return { endedReason: "line busy", status: "busy" };
    case "failed":
      return { endedReason: "call failed", status: "failed" };
    case "canceled":
      return { endedReason: "call cancelled", status: "failed" };
    default:
      return null;
  }
}
