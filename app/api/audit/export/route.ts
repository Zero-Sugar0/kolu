import { z } from "zod";
import { loadAuditRows } from "@/lib/audit/export";
import { auditCsv } from "@/lib/audit/rows";
import { badInput, currentOwner, unauthorized } from "@/lib/voice/api-auth";

const MAX_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

// The owner's audit record as a CSV: who did what, when, on which resource, and
// with what outcome. Defaults to the last 90 days, at most a year.
export async function GET(request: Request) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const url = new URL(request.url);
  const parsed = z
    .object({
      from: z.iso.datetime().optional(),
      to: z.iso.datetime().optional(),
    })
    .safeParse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
  if (!parsed.success) {
    return badInput(
      "Dates must be ISO timestamps, such as 2026-01-01T00:00:00Z."
    );
  }
  const to = parsed.data.to ? new Date(parsed.data.to) : new Date();
  const from = parsed.data.from
    ? new Date(parsed.data.from)
    : new Date(to.getTime() - 90 * DAY_MS);
  if (from > to || to.getTime() - from.getTime() > MAX_DAYS * DAY_MS) {
    return badInput(
      "Choose a range of up to one year, ending after it starts."
    );
  }

  const rows = await loadAuditRows(userId, from, to);
  const day = to.toISOString().slice(0, 10);
  return new Response(auditCsv(rows), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="yed-audit-${day}.csv"`,
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
}
