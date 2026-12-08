"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth, signOut } from "@/app/(auth)/auth";
import { db, getUserById } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

export type DeleteAccountState = { error?: string };

const deleteSchema = z.object({ confirm: z.string() });

// Closes the account. Sign-in is blocked from now on, and the data is removed by
// a follow-up purge. The owner is signed out at once.
export async function requestAccountDeletion(
  _state: DeleteAccountState,
  formData: FormData
): Promise<DeleteAccountState> {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return { error: "Sign in with a registered account to delete it." };
  }
  const parsed = deleteSchema.safeParse({ confirm: formData.get("confirm") });
  const account = await getUserById(session.user.id);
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

  await signOut({ redirectTo: "/login?deleted=1" });
  return {};
}
