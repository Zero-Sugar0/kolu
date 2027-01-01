import { loadCompleteAuditRows } from "@/lib/audit/export";
import { parseAuditRange } from "@/lib/audit/range";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

// Rows per page. Each row can hold a rendered detail, so pages stay short enough to read.
const PAGE_ROWS = 20;

// One page of the audit record for the Settings page, newest first. The full
// record is the CSV download.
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
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const loaded = await loadCompleteAuditRows(userId, range.from, range.to);
  const newestFirst = [...loaded.rows].reverse();
  const total = newestFirst.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_ROWS));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_ROWS;
  const rows = newestFirst.slice(start, start + PAGE_ROWS);

  return Response.json({
    page: current,
    pageCount,
    rows: rows.map((row) => ({ ...row, at: row.at.toISOString() })),
    total,
  });
}
