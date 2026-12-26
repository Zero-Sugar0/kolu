import "server-only";

import { notFound } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { getUserById } from "@/lib/db/queries";
import { isPlatformOwner } from "./owner";

// Gate for every owner page and every owner data read. Anyone who is not the
// configured owner gets a 404, not a sign-in prompt, so the page does not reveal
// that it exists. The email is read from the database, not the session token.
export async function requirePlatformOwner(): Promise<void> {
  const session = await auth();
  const actorId = session?.user?.actorId;
  if (!actorId || session.user.type === "guest") {
    notFound();
  }

  const account = await getUserById(actorId);
  const configured = process.env.PLATFORM_OWNER_EMAIL;
  if (!account || !isPlatformOwner(account.email, configured)) {
    notFound();
  }
}
