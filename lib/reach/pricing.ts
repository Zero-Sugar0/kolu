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

// Rewrites a Reach response so every price the agent sees is the owner's price. The
// provider's own cost fields are removed, so the markup cannot be worked out from them.
export function reachPriceForAgent(body: unknown): unknown {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return body;
  }
  const copy = JSON.parse(JSON.stringify(body)) as Record<string, unknown>;

  const price = copy.price as { amount?: { value?: unknown } } | undefined;
  if (
    price?.amount &&
    typeof price.amount.value === "number" &&
    Number.isFinite(price.amount.value)
  ) {
    price.amount.value = reachCustomerPriceUsd(price.amount.value);
  }

  const billing = copy.billing as Record<string, unknown> | undefined;
  const reported = billing?.reportedCost as
    | { unit?: unknown; value?: unknown }
    | undefined;
  if (billing && reported) {
    const providerUsd =
      reported.unit === "MICRO_DOLLAR" && typeof reported.value === "number"
        ? reported.value / 1_000_000
        : null;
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
  return copy;
}
