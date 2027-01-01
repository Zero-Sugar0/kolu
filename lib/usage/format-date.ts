export function formatUsageDate(
  date: Date,
  timeZone: string | null | undefined
): string {
  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    timeZone: timeZone || "UTC",
    year: "numeric",
  });
}

const INVOICE_STATUS: Record<string, string> = {
  paid: "Paid",
  pending: "Pending",
  refunded: "Refunded",
  void: "Void",
};

export function invoiceStatusLabel(status: string): string {
  return INVOICE_STATUS[status] ?? status.replaceAll("_", " ");
}
