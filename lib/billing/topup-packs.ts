// Prepaid chat-credit packs. A pack is offered only when its Polar product id
// is set. With none set, checkout, the webhook grant, and the usage-page buttons
// stay off.

export const TOPUP_PACKS = [
  { credits: 1000, env: "POLAR_TOPUP_PRODUCT_1K", id: "1k" },
  { credits: 3000, env: "POLAR_TOPUP_PRODUCT_3K", id: "3k" },
  { credits: 10_000, env: "POLAR_TOPUP_PRODUCT_10K", id: "10k" },
] as const;

export type TopUpPackId = (typeof TOPUP_PACKS)[number]["id"];

export function topUpPackById(id: string) {
  return TOPUP_PACKS.find((pack) => pack.id === id) ?? null;
}

export function topUpPackForProductId(
  productId: string,
  env: Record<string, string | undefined> = process.env
) {
  return (
    TOPUP_PACKS.find((pack) => {
      const configured = env[pack.env];
      return Boolean(configured) && configured === productId;
    }) ?? null
  );
}

export function configuredTopUpPacks(
  env: Record<string, string | undefined> = process.env
) {
  return TOPUP_PACKS.flatMap((pack) => {
    const productId = env[pack.env];
    return productId ? [{ credits: pack.credits, id: pack.id, productId }] : [];
  });
}

export function topUpsEnabled(
  env: Record<string, string | undefined> = process.env
) {
  return configuredTopUpPacks(env).length > 0;
}
