// Auth.js reads AUTH_SECRET, then the older NEXTAUTH_SECRET name. Middleware
// and token checks must use the same fallback, or GET / fails with
// MissingSecret even when only the legacy name is set.
export function getAuthSecret(): string | undefined {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  return secret || undefined;
}
