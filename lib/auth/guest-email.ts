import { randomUUID } from "node:crypto";

// Guest rows are identified by email. Historical guests used guest-<digits>
// from Date.now(); new guests use guest-<uuid>. Duplicate extras rewritten by
// migration 0096 keep the original address plus -<id>.
export function nextGuestEmail(): string {
  return `guest-${randomUUID()}`;
}
