import { loadAuditRows } from "@/lib/audit/export";
import { parseAuditRange } from "@/lib/audit/range";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

// Rows per page. Each row can hold a rendered detail, so pages stay short enough to read.
const PAGE_ROWS = 20;

// One page of the audit record for the Settings page, newest first. The screen keeps the
// `nextBefore` of each page it has shown, so Previous can return to it. The full record is
// the CSV download.
export async function GET(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const params = new URL(request.url).searchParams;
  const range = parseAuditRange(params);
  if ("error" in range) {
    return badInput(range.error);
  }
  const rawBefore = params.get("before");
  const before = rawBefore ? new Date(rawBefore) : null;
  if (before && Number.isNaN(before.getTime())) {
    return badInput("before must be an ISO timestamp.");
  }
  const to = before && before < range.to ? before : range.to;

  // One extra row tells us whether an older page exists.
  const rows = await loadAuditRows(userId, range.from, to, PAGE_ROWS + 1);
  const newest = rows.slice(-(PAGE_ROWS + 1));
  const hasMore = newest.length > PAGE_ROWS;
  const page = hasMore ? newest.slice(1) : newest;
  const nextBefore = hasMore && page[0] ? page[0].at.toISOString() : null;

  return Response.json({
    hasMore,
    nextBefore,
    rows: page.reverse().map((row) => ({ ...row, at: row.at.toISOString() })),
  });
}
