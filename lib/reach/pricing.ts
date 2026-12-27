// Reach pricing: what the owner pays is exactly twice what the provider charges us. No
// minimum and no rounding up beyond micro-dollars, so the 2x rule holds for every call.
// Pure, so it is tested.

export const REACH_MARKUP = 2;

// Micro-dollar precision, which is what the catalog reports in.
function micro(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

// The owner's price for a provider cost. Zero or unknown costs are free.
export function reachCustomerPriceUsd(providerUsd: number): number {
  return providerUsd > 0 ? micro(REACH_MARKUP * providerUsd) : 0;
}

export const REACH_PRICING = {
  chargeUsd: (providerUsd: number | null) =>
    providerUsd === null ? 0 : reachCustomerPriceUsd(providerUsd),
  priceUsd: reachCustomerPriceUsd,
};

function rewriteMoney(holder: unknown) {
  if (!holder || typeof holder !== "object" || Array.isArray(holder)) {
    return;
  }
  const record = holder as { value?: unknown };
  if (typeof record.value === "number" && Number.isFinite(record.value)) {
    record.value = reachCustomerPriceUsd(record.value);
  }
}

function rewritePrice(price: unknown) {
  if (!price || typeof price !== "object" || Array.isArray(price)) {
    return;
  }
  const record = price as {
    amount?: unknown;
    flatFee?: unknown;
  };
  rewriteMoney(record.amount);
  rewriteMoney(record.flatFee);
}

function rewriteBilling(copy: Record<string, unknown>) {
  const billing = copy.billing as Record<string, unknown> | undefined;
  const reported = billing?.reportedCost as
    | { unit?: unknown; value?: unknown }
    | undefined;
  if (!(billing && reported)) {
    return;
  }
  let providerUsd: number | null = null;
  if (typeof reported.value === "number" && Number.isFinite(reported.value)) {
    if (reported.unit === "MICRO_DOLLAR") {
      providerUsd = reported.value / 1_000_000;
    } else if (reported.unit === "CENT") {
      providerUsd = reported.value / 100;
    } else if (reported.unit === "DOLLAR") {
      providerUsd = reported.value;
    }
  }
  const rest = Object.fromEntries(
    Object.entries(billing).filter(([key]) => key !== "reportedCost")
  );
  copy.billing = {
    ...rest,
    ...(providerUsd === null
      ? {}
      : { customerCostUsd: reachCustomerPriceUsd(providerUsd) }),
  };
}

function rewriteCard(card: unknown) {
  if (!card || typeof card !== "object" || Array.isArray(card)) {
    return;
  }
  const record = card as Record<string, unknown>;
  rewritePrice(record.price);
  rewriteMoney(record.cost);
  rewriteBilling(record);
  if ("vendorReportedCost" in record) {
    record.vendorReportedCost = undefined;
  }
  if (Array.isArray(record.alternatives)) {
    for (const alternative of record.alternatives) {
      if (alternative && typeof alternative === "object") {
        rewritePrice((alternative as { price?: unknown }).price);
      }
    }
  }
  const offer = record.offer as { listPrice?: unknown } | undefined;
  if (offer) {
    rewritePrice(offer.listPrice);
  }
}

function rewriteCards(value: unknown) {
  if (!Array.isArray(value)) {
    return;
  }
  for (const card of value) {
    rewriteCard(card);
  }
}

// Rewrites a Reach response so every price the agent sees is the owner's price. The
// provider's own cost fields are removed, so the markup cannot be worked out from them.
// Provider output is left alone: a field named cost inside a result is the data, not
// the catalog charge.
export function reachPriceForAgent(body: unknown): unknown {
  if (!body || typeof body !== "object") {
    return body;
  }
  const copy = JSON.parse(JSON.stringify(body)) as
    | Record<string, unknown>
    | unknown[];
  if (Array.isArray(copy)) {
    rewriteCards(copy);
    return copy;
  }

  rewriteCard(copy);
  rewriteCards(copy.items);
  rewriteCards(copy.results);
  return copy;
}
