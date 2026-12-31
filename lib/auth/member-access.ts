import { canManageTeam, type WorkspaceRole } from "@/lib/workspace/rules";

// Session shape used by route handlers. Guests are signed in, but they are not
// workspace members: `session.user.id` is the guest account, and `role` is
// reported as owner, so a role check alone would let a guest through.
export type MemberSession = {
  user?: {
    id?: string;
    role?: WorkspaceRole;
    type?: string;
  } | null;
} | null;

export function memberUserId(session: MemberSession): string | null {
  const user = session?.user;
  if (!user?.id || user.type === "guest") {
    return null;
  }
  return user.id;
}

export function unauthorizedMember() {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export function forbiddenManager() {
  return Response.json({ error: "forbidden" }, { status: 403 });
}

// Owner-wide settings and approval decisions. Guests are rejected first,
// because a guest session is labelled role owner.
export function workspaceManagerId(session: MemberSession): string | null {
  const userId = memberUserId(session);
  if (!userId) {
    return null;
  }
  const role = session?.user?.role;
  if (!(role && canManageTeam(role))) {
    return null;
  }
  return userId;
}

export function canDeleteWorkspaceChats(session: MemberSession): boolean {
  const user = session?.user;
  if (!user?.id) {
    return false;
  }
  // A guest may clear their own chats. A workspace member must not wipe the
  // owner's history: `session.user.id` is the workspace owner.
  if (user.type === "guest") {
    return true;
  }
  return Boolean(user.role && canManageTeam(user.role));
}
