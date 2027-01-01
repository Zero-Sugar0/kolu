import { participantEmailFromRecall } from "@/lib/meetings/participant-email";

export function emailsFromRecallTranscript(
  payload: unknown
): { email: string; id: number | null; name: string | null }[] {
  if (!Array.isArray(payload)) {
    return [];
  }
  const found: { email: string; id: number | null; name: string | null }[] = [];
  for (const entry of payload) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }
    const { participant } = entry as { participant?: unknown };
    const email = participantEmailFromRecall(participant);
    if (!email) {
      continue;
    }
    const row = participant as {
      id?: number | string | null;
      name?: string | null;
    };
    const id = Number(row.id);
    found.push({
      email,
      id: Number.isFinite(id) ? id : null,
      name: typeof row.name === "string" ? row.name : null,
    });
  }
  return found;
}
