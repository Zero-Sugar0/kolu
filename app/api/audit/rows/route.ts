import { loadAuditRows } from "@/lib/audit/export";
import { parseAuditRange } from "@/lib/audit/range";
import { badInput, currentOwner, unauthorized } from "@/lib/voice/api-auth";

const PREVIEW_ROWS = 100;

// The latest audit rows for the Settings page. The full record is the CSV download.
export async function GET(request: Request) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const range = parseAuditRange(new URL(request.url).searchParams);
  if ("error" in range) {
    return badInput(range.error);
  }
  const rows = await loadAuditRows(userId, range.from, range.to);
  const latest = rows.slice(-PREVIEW_ROWS).reverse();
  return Response.json({
    rows: latest.map((row) => ({ ...row, at: row.at.toISOString() })),
    total: rows.length,
  });
}
