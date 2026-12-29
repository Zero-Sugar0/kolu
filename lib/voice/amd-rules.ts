// Twilio AMD AnsweredBy values from the official AMD guide. Pure.

export const MACHINE_ANSWERED_BY = [
  "machine_start",
  "machine_end_beep",
  "machine_end_silence",
  "machine_end_other",
  "fax",
] as const;

export function isMachineAnswer(
  answeredBy: string | null | undefined
): boolean {
  if (!answeredBy) {
    return false;
  }
  return (MACHINE_ANSWERED_BY as readonly string[]).includes(answeredBy);
}

export function voicemailScript(purpose: string | null | undefined): string {
  const topic = purpose?.trim() || "a follow-up";
  return `Hello, this is an automated call about ${topic}. We will follow up in writing. Goodbye.`;
}
