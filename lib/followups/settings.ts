import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

export type PreferredMailApp = "gmail" | "outlook";
export type FollowupChaseCadence = "standard" | "relaxed";
export type FollowupVoicemailBehavior = "hangup_draft" | "leave_message";

export type FollowupPhase3Settings = {
  followupCallRetriesEnabled: boolean;
  followupChaseCadence: FollowupChaseCadence;
  followupChasersEnabled: boolean;
  followupVoicemailBehavior: FollowupVoicemailBehavior;
};

function cadenceOf(value: string | null | undefined): FollowupChaseCadence {
  return value === "relaxed" ? "relaxed" : "standard";
}

function voicemailOf(
  value: string | null | undefined
): FollowupVoicemailBehavior {
  return value === "leave_message" ? "leave_message" : "hangup_draft";
}

export async function loadFollowupPhase3Settings(
  userId: string
): Promise<FollowupPhase3Settings> {
  const [row] = await db
    .select({
      followupCallRetriesEnabled: user.followupCallRetriesEnabled,
      followupChaseCadence: user.followupChaseCadence,
      followupChasersEnabled: user.followupChasersEnabled,
      followupVoicemailBehavior: user.followupVoicemailBehavior,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return {
    followupCallRetriesEnabled: row?.followupCallRetriesEnabled === true,
    followupChaseCadence: cadenceOf(row?.followupChaseCadence),
    followupChasersEnabled: row?.followupChasersEnabled !== false,
    followupVoicemailBehavior: voicemailOf(row?.followupVoicemailBehavior),
  };
}

export async function saveFollowupPhase3Settings(
  userId: string,
  patch: Partial<FollowupPhase3Settings>
): Promise<FollowupPhase3Settings> {
  await db
    .update(user)
    .set({
      ...(patch.followupCallRetriesEnabled === undefined
        ? {}
        : { followupCallRetriesEnabled: patch.followupCallRetriesEnabled }),
      ...(patch.followupChaseCadence
        ? { followupChaseCadence: patch.followupChaseCadence }
        : {}),
      ...(patch.followupChasersEnabled === undefined
        ? {}
        : { followupChasersEnabled: patch.followupChasersEnabled }),
      ...(patch.followupVoicemailBehavior
        ? { followupVoicemailBehavior: patch.followupVoicemailBehavior }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(user.id, userId));
  return loadFollowupPhase3Settings(userId);
}

export async function loadPreferredMailApp(
  userId: string
): Promise<PreferredMailApp> {
  const [row] = await db
    .select({ preferredMailApp: user.preferredMailApp })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row?.preferredMailApp === "outlook" ? "outlook" : "gmail";
}

export async function savePreferredMailApp(
  userId: string,
  preferredMailApp: PreferredMailApp
): Promise<PreferredMailApp> {
  const [row] = await db
    .update(user)
    .set({ preferredMailApp, updatedAt: new Date() })
    .where(eq(user.id, userId))
    .returning({ preferredMailApp: user.preferredMailApp });
  return row?.preferredMailApp === "outlook" ? "outlook" : "gmail";
}

export async function loadPreferredMailAccountId(
  userId: string,
  toolkit: PreferredMailApp
): Promise<string | null> {
  const [row] = await db
    .select({
      preferredGmailAccountId: user.preferredGmailAccountId,
      preferredOutlookAccountId: user.preferredOutlookAccountId,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const value =
    toolkit === "outlook"
      ? row?.preferredOutlookAccountId
      : row?.preferredGmailAccountId;
  return value?.trim() ? value : null;
}

export async function savePreferredMailAccountId(
  userId: string,
  toolkit: PreferredMailApp,
  accountId: string | null
): Promise<string | null> {
  const [row] = await db
    .update(user)
    .set(
      toolkit === "outlook"
        ? { preferredOutlookAccountId: accountId, updatedAt: new Date() }
        : { preferredGmailAccountId: accountId, updatedAt: new Date() }
    )
    .where(eq(user.id, userId))
    .returning({
      preferredGmailAccountId: user.preferredGmailAccountId,
      preferredOutlookAccountId: user.preferredOutlookAccountId,
    });
  const value =
    toolkit === "outlook"
      ? row?.preferredOutlookAccountId
      : row?.preferredGmailAccountId;
  return value?.trim() ? value : null;
}
