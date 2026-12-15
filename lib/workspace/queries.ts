import "server-only";

import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { chat, user, workspaceInvite, workspaceMember } from "@/lib/db/schema";
import { hashToken, newRawToken, normalizeEmail } from "../auth/token-core";
import { inviteExpiry, inviteIsOpen } from "./invite-core";
import {
  type GrantableRole,
  isWorkspaceRole,
  type WorkspaceRole,
} from "./rules";

export type Workspace = { workspaceId: string; role: WorkspaceRole };

// The workspace an account works in. An account with no membership row owns its
// own workspace, so every existing account keeps working unchanged.
export async function resolveWorkspace(userId: string): Promise<Workspace> {
  const [row] = await db
    .select({
      role: workspaceMember.role,
      workspaceId: workspaceMember.workspaceId,
    })
    .from(workspaceMember)
    .where(eq(workspaceMember.userId, userId))
    .limit(1);
  if (!row) {
    return { role: "owner", workspaceId: userId };
  }
  return {
    role: isWorkspaceRole(row.role) ? row.role : "member",
    workspaceId: row.workspaceId,
  };
}

export async function listMembers(workspaceId: string) {
  return await db
    .select({
      createdAt: workspaceMember.createdAt,
      email: user.email,
      name: user.name,
      role: workspaceMember.role,
      userId: workspaceMember.userId,
    })
    .from(workspaceMember)
    .innerJoin(user, eq(user.id, workspaceMember.userId))
    .where(eq(workspaceMember.workspaceId, workspaceId))
    .orderBy(asc(workspaceMember.createdAt));
}

export async function listOpenInvites(workspaceId: string) {
  return await db
    .select({
      email: workspaceInvite.email,
      expiresAt: workspaceInvite.expiresAt,
      id: workspaceInvite.id,
      role: workspaceInvite.role,
    })
    .from(workspaceInvite)
    .where(
      and(
        eq(workspaceInvite.workspaceId, workspaceId),
        isNull(workspaceInvite.acceptedAt),
        isNull(workspaceInvite.revokedAt),
        gt(workspaceInvite.expiresAt, new Date())
      )
    )
    .orderBy(asc(workspaceInvite.createdAt));
}

export type InviteError = "already_member" | "already_in_team" | "own_account";

// Creates an invitation and returns the raw link token. The email is sent by the caller.
export async function createInvite(input: {
  email: string;
  invitedById: string;
  role: GrantableRole;
  workspaceId: string;
}): Promise<
  { ok: true; id: string; token: string } | { ok: false; reason: InviteError }
> {
  const email = normalizeEmail(input.email);
  const [target] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);

  if (target) {
    if (target.id === input.workspaceId) {
      return { ok: false, reason: "already_member" };
    }
    const [existing] = await db
      .select({ workspaceId: workspaceMember.workspaceId })
      .from(workspaceMember)
      .where(eq(workspaceMember.userId, target.id))
      .limit(1);
    if (existing?.workspaceId === input.workspaceId) {
      return { ok: false, reason: "already_member" };
    }
    if (existing) {
      return { ok: false, reason: "already_in_team" };
    }
  }

  const now = new Date();
  // A new invitation replaces any open one for the same address.
  await db
    .update(workspaceInvite)
    .set({ revokedAt: now })
    .where(
      and(
        eq(workspaceInvite.workspaceId, input.workspaceId),
        eq(workspaceInvite.email, email),
        isNull(workspaceInvite.acceptedAt),
        isNull(workspaceInvite.revokedAt)
      )
    );

  const raw = newRawToken();
  const [created] = await db
    .insert(workspaceInvite)
    .values({
      email,
      expiresAt: inviteExpiry(now),
      invitedById: input.invitedById,
      role: input.role,
      tokenHash: hashToken(raw),
      workspaceId: input.workspaceId,
    })
    .returning({ id: workspaceInvite.id });
  return { id: created.id, ok: true, token: raw };
}

export async function revokeInvite(workspaceId: string, inviteId: string) {
  await db
    .update(workspaceInvite)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(workspaceInvite.id, inviteId),
        eq(workspaceInvite.workspaceId, workspaceId),
        isNull(workspaceInvite.acceptedAt),
        isNull(workspaceInvite.revokedAt)
      )
    );
}

export async function memberRole(
  workspaceId: string,
  userId: string
): Promise<WorkspaceRole | null> {
  const [row] = await db
    .select({ role: workspaceMember.role })
    .from(workspaceMember)
    .where(
      and(
        eq(workspaceMember.workspaceId, workspaceId),
        eq(workspaceMember.userId, userId)
      )
    )
    .limit(1);
  if (!row) {
    return null;
  }
  return isWorkspaceRole(row.role) ? row.role : "member";
}

export async function setMemberRole(
  workspaceId: string,
  userId: string,
  role: GrantableRole
) {
  await db
    .update(workspaceMember)
    .set({ role })
    .where(
      and(
        eq(workspaceMember.workspaceId, workspaceId),
        eq(workspaceMember.userId, userId)
      )
    );
}

export async function removeMember(workspaceId: string, userId: string) {
  await db
    .delete(workspaceMember)
    .where(
      and(
        eq(workspaceMember.workspaceId, workspaceId),
        eq(workspaceMember.userId, userId)
      )
    );
}

export async function hasTeamMembers(workspaceId: string): Promise<boolean> {
  const [row] = await db
    .select({ userId: workspaceMember.userId })
    .from(workspaceMember)
    .where(eq(workspaceMember.workspaceId, workspaceId))
    .limit(1);
  return Boolean(row);
}

export type InviteLookup =
  | { status: "missing" }
  | { status: "closed" }
  | { status: "open"; email: string; role: GrantableRole; workspaceId: string };

export async function lookupInvite(raw: string): Promise<InviteLookup> {
  const [invite] = await db
    .select()
    .from(workspaceInvite)
    .where(eq(workspaceInvite.tokenHash, hashToken(raw)))
    .limit(1);
  if (!invite) {
    return { status: "missing" };
  }
  if (!inviteIsOpen(invite, new Date())) {
    return { status: "closed" };
  }
  return {
    email: invite.email,
    role: invite.role === "admin" ? "admin" : "member",
    status: "open",
    workspaceId: invite.workspaceId,
  };
}

export type AcceptResult =
  | { ok: true; workspaceId: string }
  | {
      ok: false;
      reason:
        | "invalid"
        | "email_mismatch"
        | "has_own_plan"
        | "has_own_chats"
        | "owns_team"
        | "in_other_team";
    };

// Joins the invitation's workspace. The account must be the invited address, must
// not hold its own plan, chats or team, and must not already be in another team.
// Claiming the invite and adding the member happen in one transaction.
export async function acceptInvite(
  raw: string,
  userId: string
): Promise<AcceptResult> {
  const lookup = await lookupInvite(raw);
  if (lookup.status !== "open") {
    return { ok: false, reason: "invalid" };
  }
  if (lookup.workspaceId === userId) {
    return { ok: false, reason: "invalid" };
  }

  const [account] = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!account || normalizeEmail(account.email) !== lookup.email) {
    return { ok: false, reason: "email_mismatch" };
  }
  if (await entitledPlanFor(userId)) {
    return { ok: false, reason: "has_own_plan" };
  }
  const [ownChat] = await db
    .select({ id: chat.id })
    .from(chat)
    .where(eq(chat.userId, userId))
    .limit(1);
  if (ownChat) {
    return { ok: false, reason: "has_own_chats" };
  }
  if (await hasTeamMembers(userId)) {
    return { ok: false, reason: "owns_team" };
  }
  const current = await resolveWorkspace(userId);
  if (current.workspaceId !== userId) {
    if (current.workspaceId === lookup.workspaceId) {
      return { ok: true, workspaceId: lookup.workspaceId };
    }
    return { ok: false, reason: "in_other_team" };
  }

  return await db.transaction(async (tx) => {
    const now = new Date();
    const [claimed] = await tx
      .update(workspaceInvite)
      .set({ acceptedAt: now })
      .where(
        and(
          eq(workspaceInvite.tokenHash, hashToken(raw)),
          isNull(workspaceInvite.acceptedAt),
          isNull(workspaceInvite.revokedAt),
          gt(workspaceInvite.expiresAt, now)
        )
      )
      .returning({
        invitedById: workspaceInvite.invitedById,
        role: workspaceInvite.role,
        workspaceId: workspaceInvite.workspaceId,
      });
    if (!claimed) {
      return { ok: false, reason: "invalid" } as const;
    }
    await tx.insert(workspaceMember).values({
      invitedById: claimed.invitedById,
      role: claimed.role,
      userId,
      workspaceId: claimed.workspaceId,
    });
    return { ok: true, workspaceId: claimed.workspaceId } as const;
  });
}

export async function leaveWorkspace(userId: string) {
  await db.delete(workspaceMember).where(eq(workspaceMember.userId, userId));
}
