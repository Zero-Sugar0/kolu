import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { reportOverageCents } from "@/lib/billing/overage";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import { usdToCents } from "@/lib/usage/overage-rules";
import {
  CATALOG_CREDIT_USD,
  catalogCustomerChargeUsd,
  catalogProviderCap,
  forgeCustomerPriceUsd,
} from "@/lib/usage/rates";
import { recordUsage } from "@/lib/usage/usage";

// Included catalog credit for Forge and Reach together. It is not a card charge.
// The agent is never told the wallet balance or how many dollars are left.

export const CATALOG_CREDIT_USED =
  "The included catalog credit is used up, so this was not called. Nothing was charged to a card. The owner can see the credit on the usage page.";

export const CATALOG_NEEDS_PLAN =
  "Apps need an active plan, so this was not called. Nothing was charged. Choose a plan to use them.";

export const CATALOG_CREDIT_SHORT =
  "This call does not fit in the catalog credit that is left, so it was not made. Nothing was charged to a card. The owner can see it on the usage page.";

export type CatalogCredit<T> =
  | { ok: true; costUsd: number; value: T }
  | { ok: false; error: string };

function monthStart(now: Date = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

// Runs one catalog call inside the user's included monthly credit.
//
// The call's largest possible price is reserved before it runs, inside a
// transaction that holds a lock on the user. A call that starts while another is
// reserving waits for it, then sees the reserved amount. So calls running at the
// same time cannot all spend the same remainder. Afterwards the reservation is
// settled to the real price, or released when nothing was charged or the call
// failed.
// How a catalog provider's cost becomes the owner's charge. Forge uses the default;
// Reach uses its own exact 2x rule.
export type CatalogPricing = {
  chargeUsd: (providerCostUsd: number | null) => number;
  priceUsd: (providerCapUsd: number) => number;
};

export const FORGE_PRICING: CatalogPricing = {
  chargeUsd: catalogCustomerChargeUsd,
  priceUsd: forgeCustomerPriceUsd,
};

export async function withCatalogCredit<T>(
  userId: string,
  askedProviderUsd: number,
  run: (
    providerCapUsd: number
  ) => Promise<{ providerCostUsd: number | null; value: T }>,
  pricing: CatalogPricing = FORGE_PRICING
): Promise<CatalogCredit<T>> {
  // Trial owners and lapsed plans get no catalog calls, not even the included credit.
  if (!(await entitledPlanFor(userId))) {
    return { error: CATALOG_NEEDS_PLAN, ok: false };
  }
  const reserved = await reserveCatalogCredit(
    userId,
    askedProviderUsd,
    pricing
  );
  if (!reserved.ok) {
    if (reserved.error !== CATALOG_CREDIT_USED) {
      return reserved;
    }
    return runCatalogOverage(userId, askedProviderUsd, run, pricing);
  }
  let outcome: Awaited<ReturnType<typeof run>>;
  try {
    outcome = await run(reserved.providerCapUsd);
  } catch (error) {
    // The call failed, so nothing is owed for the reservation.
    await settleReservation(reserved.id, 0);
    throw error;
  }
  const costUsd = pricing.chargeUsd(outcome.providerCostUsd);
  await settleReservation(reserved.id, costUsd);
  return { costUsd, ok: true, value: outcome.value };
}

function reserveCatalogCredit(
  userId: string,
  askedProviderUsd: number,
  pricing: CatalogPricing
): Promise<
  | { id: string; ok: true; providerCapUsd: number }
  | { error: string; ok: false }
> {
  return db.transaction(async (tx) => {
    // Held until this transaction commits, so reservations for one user run one
    // at a time.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`catalog:${userId}`}))`
    );
    const [spent] = await tx
      .select({
        total: sql<number>`coalesce(sum(${usageEvent.costUsd}), 0)::float`,
      })
      .from(usageEvent)
      .where(
        and(
          eq(usageEvent.userId, userId),
          eq(usageEvent.kind, "catalog_call"),
          gte(usageEvent.createdAt, monthStart())
        )
      );
    const remainingUsd = Math.max(0, CATALOG_CREDIT_USD - (spent?.total ?? 0));
    const providerCapUsd = catalogProviderCap(remainingUsd, askedProviderUsd);
    if (providerCapUsd === null) {
      return { error: CATALOG_CREDIT_USED, ok: false as const };
    }
    const [row] = await tx
      .insert(usageEvent)
      .values({
        costUsd: pricing.priceUsd(providerCapUsd),
        kind: "catalog_call",
        quantity: 1,
        userId,
      })
      .returning({ id: usageEvent.id });
    return { id: row.id, ok: true as const, providerCapUsd };
  });
}

// A zero cost removes the reservation, so a call that charged nothing spends no
// credit. A positive cost replaces the reserved amount with the real price.
async function settleReservation(id: string, costUsd: number) {
  if (costUsd > 0) {
    await db.update(usageEvent).set({ costUsd }).where(eq(usageEvent.id, id));
    return;
  }
  await db.delete(usageEvent).where(eq(usageEvent.id, id));
}

// Once the included credit is used up, a paying owner's call still runs. It is billed at
// the 2x price, and reported to Polar. A trial owner is refused, as
// before, so nothing runs without being paid for.
async function runCatalogOverage<T>(
  userId: string,
  askedProviderUsd: number,
  run: (
    providerCapUsd: number
  ) => Promise<{ providerCostUsd: number | null; value: T }>,
  pricing: CatalogPricing
): Promise<CatalogCredit<T>> {
  const plan = await entitledPlanFor(userId);
  if (!plan) {
    return { error: CATALOG_CREDIT_USED, ok: false };
  }
  const outcome = await run(askedProviderUsd);
  // The owner pays the 2x price for an overage call. No fee is added.
  const costUsd =
    outcome.providerCostUsd !== null && outcome.providerCostUsd > 0
      ? pricing.chargeUsd(outcome.providerCostUsd)
      : 0;
  if (costUsd > 0) {
    await recordUsage({
      costUsd,
      kind: "catalog_overage",
      quantity: 1,
      userId,
    });
    await reportOverageCents({
      cents: usdToCents(costUsd),
      meter: "catalog",
      plan,
      userId,
    });
  }
  return { costUsd, ok: true, value: outcome.value };
}
