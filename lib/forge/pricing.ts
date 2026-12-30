// Forge pricing: what the owner pays is exactly twice what Treg charges us.
// Pure, so it is tested. Catalog search and get rewrite displayed prices;
// provider call output is left unchanged.

import { FORGE_MARKUP, forgeCustomerPriceUsd } from "@/lib/usage/rates";

export { FORGE_MARKUP, forgeCustomerPriceUsd } from "@/lib/usage/rates";

const USD_KEYS = new Set([
  "usd",
  "usd_per_call",
  "usd_per_hit",
  "overflow_price_usd",
  "call_max_usd",
  "max_cost_usd",
  "usd_min",
  "usd_max",
]);

const DOLLAR_AMOUNT = /\$([0-9]+(?:\.[0-9]+)?)/g;

function micro(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function ownerCapToProviderUsd(ownerUsd: number): number {
  return ownerUsd / FORGE_MARKUP;
}

export function forgeChargeUsd(providerUsd: number | null): number {
  if (providerUsd === null || !(providerUsd > 0)) {
    return 0;
  }
  return micro(forgeCustomerPriceUsd(providerUsd));
}

function rewriteDollarText(text: string): string {
  return text.replace(DOLLAR_AMOUNT, (_match, amount: string) => {
    const value = Number(amount);
    if (!Number.isFinite(value)) {
      return `$${amount}`;
    }
    return `$${micro(forgeCustomerPriceUsd(value))}`;
  });
}

function rewriteUsdRange(value: unknown): unknown {
  if (typeof value === "number" && Number.isFinite(value)) {
    return forgeChargeUsd(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) =>
      typeof item === "number" && Number.isFinite(item)
        ? forgeChargeUsd(item)
        : forgePriceForAgent(item)
    );
  }
  if (value && typeof value === "object") {
    const copy = { ...(value as Record<string, unknown>) };
    for (const key of ["min", "max", "low", "high", "from", "to"]) {
      const item = copy[key];
      if (typeof item === "number" && Number.isFinite(item)) {
        copy[key] = forgeChargeUsd(item);
      }
    }
    return copy;
  }
  return value;
}

function rewriteCost(cost: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...cost };
  if (typeof copy.usd === "number" && Number.isFinite(copy.usd)) {
    copy.usd = forgeChargeUsd(copy.usd);
  }
  if (
    copy.currency === "USD" &&
    typeof copy.value === "number" &&
    Number.isFinite(copy.value)
  ) {
    copy.value = forgeChargeUsd(copy.value);
  }
  if (typeof copy.note === "string") {
    copy.note = rewriteDollarText(copy.note);
  }
  return copy;
}

// Rewrites a catalog search or get body so every USD price the agent sees is
// the owner's 2x price. Does not mutate the input.
export function forgePriceForAgent(body: unknown): unknown {
  if (Array.isArray(body)) {
    return body.map((item) => forgePriceForAgent(item));
  }
  if (!body || typeof body !== "object") {
    return body;
  }
  const source = body as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (
      key === "cost" &&
      value &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      copy[key] = rewriteCost(value as Record<string, unknown>);
      continue;
    }
    if (key === "usd_range") {
      copy[key] = rewriteUsdRange(value);
      continue;
    }
    if (
      USD_KEYS.has(key) &&
      typeof value === "number" &&
      Number.isFinite(value)
    ) {
      copy[key] = forgeChargeUsd(value);
      continue;
    }
    if (
      key === "price" &&
      typeof value === "number" &&
      Number.isFinite(value)
    ) {
      copy[key] = forgeChargeUsd(value);
      continue;
    }
    if (key === "price" && typeof value === "string") {
      copy[key] = rewriteDollarText(value);
      continue;
    }
    copy[key] = forgePriceForAgent(value);
  }
  return copy;
}
