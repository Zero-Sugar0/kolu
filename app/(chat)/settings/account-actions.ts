"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth, signOut } from "@/app/(auth)/auth";
import { db, getUserById } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { hasTeamMembers, leaveWorkspace } from "@/lib/workspace/queries";

export type DeleteAccountState = { error?: string };

const deleteSchema = z.object({ confirm: z.string() });

// Closes the account. Sign-in is blocked from now on, and the data is removed by
// a follow-up purge. The owner is signed out at once.
export async function requestAccountDeletion(
  _state: DeleteAccountState,
  formData: FormData
): Promise<DeleteAccountState> {
  const session = await auth();
  if (!session?.user?.actorId || session.user.type === "guest") {
    return { error: "Sign in with a registered account to delete it." };
  }
  // The person's own account is closed. A team owner's account holds the team's
  // data, so the team has to be removed first.
  if (
    session.user.role === "owner" &&
    (await hasTeamMembers(session.user.id))
  ) {
    return {
      error: "Remove everyone from your team before you delete the account.",
    };
  }
  const parsed = deleteSchema.safeParse({ confirm: formData.get("confirm") });
  const account = await getUserById(session.user.actorId);
  if (!(parsed.success && account)) {
    return { error: "Type your email address to confirm." };
  }
  if (
    parsed.data.confirm.trim().toLowerCase() !== account.email.toLowerCase()
  ) {
    return { error: "The email does not match the account." };
  }

  await db
    .update(user)
    .set({ deletionRequestedAt: new Date(), updatedAt: new Date() })
    .where(eq(user.id, account.id));
  // A member who leaves a team takes their seat with them.
  if (session.user.role !== "owner") {
    await leaveWorkspace(account.id);
  }

  await signOut({ redirectTo: "/login?deleted=1" });
  return {};
}
