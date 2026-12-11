import { loadAuditRows } from "@/lib/audit/export";
import { parseAuditRange } from "@/lib/audit/range";
import { auditCsv } from "@/lib/audit/rows";
import { badInput, currentOwner, unauthorized } from "@/lib/voice/api-auth";

// The owner's audit record as a CSV: who did what, when, on which resource, and
// with what outcome. Defaults to the last 90 days, at most a year.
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
  const day = range.to.toISOString().slice(0, 10);
  return new Response(auditCsv(rows), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="yed-audit-${day}.csv"`,
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
}
