import {
  BROWSER_OVERAGE_USD_PER_MINUTE,
  CALL_OVERAGE_USD,
  includedMeetingHours,
  MEETING_OVERAGE_USD_PER_HOUR,
} from "@/lib/billing/allowances";
import type { PlanId } from "@/lib/billing/plans";
import type { UsageSummaryRow } from "@/lib/usage/usage";

export type OverageLine = {
  amountUsd: number;
  id: "browser" | "call" | "catalog" | "extra_number" | "meeting";
  label: string;
  quantity: number;
  rateLabel: string;
  unit: string;
};

function quantityOf(rows: UsageSummaryRow[], kind: UsageSummaryRow["kind"]) {
  return rows.find((row) => row.kind === kind)?.quantity ?? 0;
}

function costOf(rows: UsageSummaryRow[], kind: UsageSummaryRow["kind"]) {
  return rows.find((row) => row.kind === kind)?.estimatedCostUsd ?? 0;
}

// Customer overage for this cycle. Internal costUsd is never used here, except
// catalog and extra-number rows, which already store the customer charge.
export function overageLines(
  rows: UsageSummaryRow[],
  plan: PlanId | null
): OverageLine[] {
  const callMinutes = quantityOf(rows, "call_overage");
  const meetingHours = quantityOf(rows, "meeting_hour");
  const meetingOverage = Math.max(0, meetingHours - includedMeetingHours(plan));
  const browserMinutes = quantityOf(rows, "browser_overage");
  const catalogUsd = costOf(rows, "catalog_overage");
  const extraUsd = costOf(rows, "extra_number");
  const extraQty = quantityOf(rows, "extra_number");
  const lines: OverageLine[] = [];
  if (callMinutes > 0) {
    lines.push({
      amountUsd: callMinutes * CALL_OVERAGE_USD,
      id: "call",
      label: "Extra call minutes",
      quantity: callMinutes,
      rateLabel: "$0.14 / minute",
      unit: "minutes",
    });
  }
  if (meetingOverage > 0) {
    lines.push({
      amountUsd: meetingOverage * MEETING_OVERAGE_USD_PER_HOUR,
      id: "meeting",
      label: "Extra meeting hours",
      quantity: meetingOverage,
      rateLabel: "$1.80 / hour",
      unit: "hours",
    });
  }
  if (browserMinutes > 0) {
    lines.push({
      amountUsd: browserMinutes * BROWSER_OVERAGE_USD_PER_MINUTE,
      id: "browser",
      label: "Extra browser minutes",
      quantity: browserMinutes,
      rateLabel: "$0.10 / hour",
      unit: "minutes",
    });
  }
  if (catalogUsd > 0) {
    lines.push({
      amountUsd: catalogUsd,
      id: "catalog",
      label: "Catalog overage",
      quantity: catalogUsd,
      rateLabel: "2× provider price",
      unit: "USD",
    });
  }
  if (extraUsd > 0) {
    lines.push({
      amountUsd: extraUsd,
      id: "extra_number",
      label: "Extra phone numbers",
      quantity: extraQty,
      rateLabel: "number price + $0.25",
      unit: "numbers",
    });
  }
  return lines;
}

export function overageTotalUsd(lines: OverageLine[]): number {
  return lines.reduce((sum, line) => sum + line.amountUsd, 0);
}
