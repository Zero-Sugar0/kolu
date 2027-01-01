import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { meeting, voiceCall } from "@/lib/db/schema";
import { followupCheckTitle } from "@/lib/followups/chase-rules";
import { callCounterpartyNumber } from "@/lib/followups/contact-rules";
import { listInteractionContacts } from "@/lib/followups/contacts";

export async function resolveFollowupCheckTitle(
  userId: string,
  followupKey: string
): Promise<string> {
  const contacts = await listInteractionContacts(userId, followupKey);
  const [person] = contacts;
  const [phone] = person?.phones ?? [];
  if (person?.name || phone) {
    return followupCheckTitle({
      contactName: person?.name,
      followupKey,
      phone,
    });
  }
  if (followupKey.startsWith("call:")) {
    const [call] = await db
      .select({
        direction: voiceCall.direction,
        fromNumber: voiceCall.fromNumber,
        toNumber: voiceCall.toNumber,
      })
      .from(voiceCall)
      .where(
        and(
          eq(voiceCall.userId, userId),
          eq(voiceCall.id, followupKey.slice("call:".length))
        )
      )
      .limit(1);
    return followupCheckTitle({
      followupKey,
      phone: call ? callCounterpartyNumber(call) : null,
    });
  }
  if (followupKey.startsWith("meeting:")) {
    const [row] = await db
      .select({ purpose: meeting.purpose })
      .from(meeting)
      .where(
        and(
          eq(meeting.userId, userId),
          eq(meeting.id, followupKey.slice("meeting:".length))
        )
      )
      .limit(1);
    const title = row?.purpose?.trim();
    if (title) {
      return `Follow-up check: ${title}`.slice(0, 200);
    }
  }
  return followupCheckTitle({ followupKey });
}
