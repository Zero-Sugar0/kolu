const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeWorkspaceKey(value: string) {
  const key = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(key)) {
    throw new Error(
      "Workspace key must use letters, numbers, dots, underscores or hyphens."
    );
  }
  return key;
}

export function getWorkspaceSubpath(userId: string, workspaceId: string) {
  if (!UUID_PATTERN.test(userId) || !UUID_PATTERN.test(workspaceId)) {
    throw new Error("Invalid workspace identity.");
  }
  return `users/${userId}/workspaces/${workspaceId}`;
}
