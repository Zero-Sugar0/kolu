// Destination for the public contact form. Prefer LEGAL_CONTACT_EMAIL, then
// PLATFORM_OWNER_EMAIL.
export function contactInboxEmail(): string | undefined {
  const legal = process.env.LEGAL_CONTACT_EMAIL?.trim();
  if (legal) {
    return legal;
  }
  const owner = process.env.PLATFORM_OWNER_EMAIL?.trim();
  if (owner) {
    return owner;
  }
}
