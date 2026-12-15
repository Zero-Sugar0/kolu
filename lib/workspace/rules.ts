// Who may do what inside a workspace. The owner is the account that holds the
// plan; admins help run the team; members use the workspace's data.
export const WORKSPACE_ROLES = ["owner", "admin", "member"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

// Roles an invitation or a role change can grant. The owner is never granted.
export const GRANTABLE_ROLES = ["admin", "member"] as const;
export type GrantableRole = (typeof GRANTABLE_ROLES)[number];

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return WORKSPACE_ROLES.some((role) => role === value);
}

export function isGrantableRole(value: unknown): value is GrantableRole {
  return GRANTABLE_ROLES.some((role) => role === value);
}

export function canManageTeam(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin";
}

// Plan, checkout and account deletion belong to the owner alone.
export function canManageBilling(role: WorkspaceRole): boolean {
  return role === "owner";
}

export function canGrantAdmin(role: WorkspaceRole): boolean {
  return role === "owner";
}

export function canInvite(actor: WorkspaceRole, grant: GrantableRole): boolean {
  if (!canManageTeam(actor)) {
    return false;
  }
  return grant === "member" || canGrantAdmin(actor);
}

export function canRemove(
  actor: WorkspaceRole,
  target: WorkspaceRole
): boolean {
  if (target === "owner") {
    return false;
  }
  if (actor === "owner") {
    return true;
  }
  return actor === "admin" && target === "member";
}

// Only the owner changes roles, and never the owner's own.
export function canChangeRole(
  actor: WorkspaceRole,
  target: WorkspaceRole
): boolean {
  return actor === "owner" && target !== "owner";
}
