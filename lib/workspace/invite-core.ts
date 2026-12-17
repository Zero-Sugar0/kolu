const DAY_MS = 24 * 60 * 60 * 1000;

// Invitations stay open for a week.
export const INVITE_LIFETIME_MS = 7 * DAY_MS;

export function inviteExpiry(now: Date): Date {
  return new Date(now.getTime() + INVITE_LIFETIME_MS);
}

export function inviteIsOpen(
  invite: {
    acceptedAt: Date | null;
    expiresAt: Date;
    revokedAt: Date | null;
  },
  now: Date
): boolean {
  return (
    !(invite.acceptedAt || invite.revokedAt) &&
    invite.expiresAt.getTime() > now.getTime()
  );
}
