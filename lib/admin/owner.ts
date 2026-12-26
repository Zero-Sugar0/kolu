// The one rule for who may open the owner page. Kept free of server imports so it
// can be unit tested. The server reads the configured email; the page never does.

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

// True only when both emails are set and match, ignoring case and spaces.
// An empty configured value means nobody is the owner, so the page stays closed.
export function isPlatformOwner(
  email: string | null | undefined,
  configured: string | null | undefined
): boolean {
  const who = normalizeEmail(email);
  const owner = normalizeEmail(configured);
  return who.length > 0 && owner.length > 0 && who === owner;
}
