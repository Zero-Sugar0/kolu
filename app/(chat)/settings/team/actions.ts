"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/app/(auth)/auth";
import { appUrl } from "@/lib/auth/app-url";
import { getUserById } from "@/lib/db/queries";
import { sendEmail } from "@/lib/email/send";
import { inviteContent } from "@/lib/email/templates";
import {
  createInvite,
  leaveWorkspace,
  memberRole,
  removeMember,
  revokeInvite,
  setMemberRole,
} from "@/lib/workspace/queries";
import {
  canChangeRole,
  canInvite,
  canManageTeam,
  canRemove,
  isGrantableRole,
  type WorkspaceRole,
} from "@/lib/workspace/rules";

const PAGE = "/settings/team";

type Actor = { actorId: string; workspaceId: string; role: WorkspaceRole };

// The signed-in person, as the workspace sees them. Guests cannot manage a team.
async function currentActor(): Promise<Actor | null> {
  const session = await auth();
  if (!session?.user?.actorId || session.user.type === "guest") {
    return null;
  }
  return {
    actorId: session.user.actorId,
    role: session.user.role,
    workspaceId: session.user.id,
  };
}

function back(params: Record<string, string>): never {
  redirect(`${PAGE}?${new URLSearchParams(params).toString()}`);
}

const inviteSchema = z.object({
  email: z.email(),
  role: z.string(),
});

export async function inviteMember(formData: FormData) {
  const actor = await currentActor();
  if (!(actor && canManageTeam(actor.role))) {
    back({ error: "forbidden" });
  }

  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
  });
  if (!(parsed.success && isGrantableRole(parsed.data.role))) {
    back({ error: "invalid" });
  }
  const { email, role } = { email: parsed.data.email, role: parsed.data.role };
  if (!canInvite(actor.role, role)) {
    back({ error: "forbidden" });
  }

  const result = await createInvite({
    email,
    invitedById: actor.actorId,
    role,
    workspaceId: actor.workspaceId,
  });
  if (!result.ok) {
    back({ error: result.reason });
  }

  const [owner, inviter] = await Promise.all([
    getUserById(actor.workspaceId),
    getUserById(actor.actorId),
  ]);
  const inviterName = inviter?.name ?? inviter?.email ?? "A teammate";
  const content = inviteContent({
    inviterName,
    link: appUrl(`/invite/${result.token}`),
    role,
    workspaceName: owner?.name
      ? `${owner.name}'s workspace`
      : "their workspace",
  });

  try {
    await sendEmail({ to: email, ...content });
  } catch (error) {
    // Without the email the link is useless, so the invitation is cancelled.
    await revokeInvite(actor.workspaceId, result.id);
    console.error("[team] invite email failed", error);
    back({ error: "send_failed" });
  }
  back({ notice: "invited" });
}

export async function cancelInvite(formData: FormData) {
  const actor = await currentActor();
  if (!(actor && canManageTeam(actor.role))) {
    back({ error: "forbidden" });
  }
  const id = String(formData.get("inviteId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    back({ error: "invalid" });
  }
  await revokeInvite(actor.workspaceId, id);
  back({ notice: "revoked" });
}

export async function changeRole(formData: FormData) {
  const actor = await currentActor();
  if (!actor) {
    back({ error: "forbidden" });
  }
  const userId = String(formData.get("userId") ?? "");
  const next = String(formData.get("role") ?? "");
  if (!(isGrantableRole(next) && /^[0-9a-f-]{36}$/i.test(userId))) {
    back({ error: "invalid" });
  }
  const target = await memberRole(actor.workspaceId, userId);
  if (!(target && canChangeRole(actor.role, target))) {
    back({ error: "forbidden" });
  }
  await setMemberRole(actor.workspaceId, userId, next);
  back({ notice: "updated" });
}

export async function removeTeamMember(formData: FormData) {
  const actor = await currentActor();
  if (!actor) {
    back({ error: "forbidden" });
  }
  const userId = String(formData.get("userId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    back({ error: "invalid" });
  }
  const target = await memberRole(actor.workspaceId, userId);
  if (!(target && canRemove(actor.role, target))) {
    back({ error: "forbidden" });
  }
  await removeMember(actor.workspaceId, userId);
  back({ notice: "removed" });
}

export async function leaveTeam() {
  const actor = await currentActor();
  if (!actor || actor.role === "owner") {
    back({ error: "forbidden" });
  }
  await leaveWorkspace(actor.actorId);
  redirect("/chat");
}
