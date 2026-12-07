// The text of an owner's digest, built from counts only. Pure, so it can be
// tested without a database, and it calls no model.

export type DigestCounts = {
  overdue: string[];
  dueSoon: string[];
  waitingApproval: number;
};

// Returns null when there is nothing to report, so no message is sent.
export function formatDigest(counts: DigestCounts): string | null {
  const { overdue, dueSoon, waitingApproval } = counts;
  if (overdue.length === 0 && dueSoon.length === 0 && waitingApproval === 0) {
    return null;
  }
  const parts: string[] = [];
  if (overdue.length > 0) {
    parts.push(
      `${overdue.length} overdue: ${overdue.slice(0, 3).join("; ")}${overdue.length > 3 ? "…" : ""}`
    );
  }
  if (dueSoon.length > 0) {
    parts.push(
      `${dueSoon.length} due in the next day: ${dueSoon.slice(0, 3).join("; ")}${dueSoon.length > 3 ? "…" : ""}`
    );
  }
  if (waitingApproval > 0) {
    parts.push(
      `${waitingApproval} waiting for your approval (money, deletions or public posts)`
    );
  }
  return `Your digest: ${parts.join(". ")}.`;
}
