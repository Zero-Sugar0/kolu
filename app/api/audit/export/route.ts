import { loadCompleteAuditRows } from "@/lib/audit/export";
import { parseAuditRange } from "@/lib/audit/range";
import { auditCsv } from "@/lib/audit/rows";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

// The owner's audit record as a CSV: who did what, when, on which resource, and
// with what outcome. Defaults to the last 90 days, at most a year. Every row in
// the range is included, or the download says the range is too busy.
export async function GET(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const range = parseAuditRange(new URL(request.url).searchParams);
  if ("error" in range) {
    return badInput(range.error);
  }
  const { rows, complete } = await loadCompleteAuditRows(
    userId,
    range.from,
    range.to
  );
  if (!complete) {
    return badInput(
      "This range has too many records to export in full. Choose a shorter range."
    );
  }
  const day = range.to.toISOString().slice(0, 10);
  return new Response(auditCsv(rows), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="yed-audit-${day}.csv"`,
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
}
