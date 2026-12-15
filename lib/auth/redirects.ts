// Where to send someone after they sign in. Only a path on this site is allowed,
// so a crafted link cannot send a user to another domain.
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return null;
  }
  if (value.includes("\n") || value.includes("\r")) {
    return null;
  }
  return value;
}
