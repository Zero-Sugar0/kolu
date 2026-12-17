"use server";

import { redirect } from "next/navigation";
import { acceptInvite } from "@/lib/workspace/queries";
import { auth } from "../auth";

export async function acceptInviteAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const path = `/invite/${encodeURIComponent(token)}`;
  const session = await auth();
  if (!session?.user?.actorId || session.user.type === "guest") {
    redirect(`/login?next=${encodeURIComponent(path)}`);
  }

  const result = await acceptInvite(token, session.user.actorId);
  if (!result.ok) {
    redirect(`${path}?error=${result.reason}`);
  }
  redirect("/chat");
}
