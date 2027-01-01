import "server-only";

import { saveNameDecline, saveNameEmail } from "@/lib/followups/name-map";

export async function persistStatedEmail(input: {
  declined?: boolean;
  saved: { email: string; name: string } | null;
  speaker: string;
  userId: string;
}): Promise<void> {
  if (input.saved) {
    await saveNameEmail({
      email: input.saved.email,
      name: input.saved.name,
      source: "participant_stated",
      userId: input.userId,
    });
    return;
  }
  if (input.declined) {
    await saveNameDecline({ name: input.speaker, userId: input.userId });
  }
}
