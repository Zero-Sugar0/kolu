import "server-only";

import {
  CATALOG_CREDIT_USD,
  catalogCustomerChargeUsd,
  catalogProviderCap,
} from "@/lib/usage/rates";
import { monthlyUsage, recordUsage } from "@/lib/usage/usage";

// Included catalog credit for Forge and Reach together. It is not a card charge.
// The agent is never told the wallet balance or how many dollars are left.

export const CATALOG_CREDIT_USED =
  "The included catalog credit is used up, so this was not called. Nothing was charged to a card. The owner can see the credit on the usage page.";

export const CATALOG_CREDIT_SHORT =
  "This call does not fit in the catalog credit that is left, so it was not made. Nothing was charged to a card. The owner can see it on the usage page.";

export async function catalogSpentUsd(userId: string) {
  const rows = await monthlyUsage(userId);
  return rows.find((row) => row.kind === "catalog_call")?.estimatedCostUsd ?? 0;
}

export async function gateCatalogCall(
  userId: string,
  askedProviderUsd: number
) {
  const remainingUsd = Math.max(
    0,
    CATALOG_CREDIT_USD - (await catalogSpentUsd(userId))
  );
  const providerCapUsd = catalogProviderCap(remainingUsd, askedProviderUsd);
  if (providerCapUsd === null) {
    return { error: CATALOG_CREDIT_USED, ok: false as const };
  }
  return { ok: true as const, providerCapUsd };
}

// Records the customer price (twice the provider cost). Returns that price so the
// tool can show it. Returns 0 when the provider did not charge.
export async function recordCatalogCharge(
  userId: string,
  providerCostUsd: number | null
) {
  const chargedUsd = catalogCustomerChargeUsd(providerCostUsd);
  if (!(chargedUsd > 0)) {
    return 0;
  }
  await recordUsage({
    costUsd: chargedUsd,
    kind: "catalog_call",
    quantity: 1,
    userId,
  });
  return chargedUsd;
}
