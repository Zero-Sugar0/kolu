// The date range an audit query asks for. Pure, so the CSV download and the list
// on the Settings page read the same rules.
export const AUDIT_MAX_DAYS = 366;
export const AUDIT_DEFAULT_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export type AuditRange = { from: Date; to: Date };

export function parseAuditRange(
  params: URLSearchParams,
  now = new Date()
): AuditRange | { error: string } {
  const rawFrom = params.get("from");
  const rawTo = params.get("to");
  const to = rawTo ? new Date(rawTo) : now;
  const from = rawFrom
    ? new Date(rawFrom)
    : new Date(to.getTime() - AUDIT_DEFAULT_DAYS * DAY_MS);
  if (Number.isNaN(to.getTime()) || Number.isNaN(from.getTime())) {
    return {
      error: "Dates must be ISO timestamps, such as 2026-01-01T00:00:00Z.",
    };
  }
  if (from > to || to.getTime() - from.getTime() > AUDIT_MAX_DAYS * DAY_MS) {
    return {
      error: "Choose a range of up to one year, ending after it starts.",
    };
  }
  return { from, to };
}
