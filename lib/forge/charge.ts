import "server-only";

import { providerCostFromReply } from "@/lib/forge/cost";
import { forgeCallAlreadyBilled, recordForgeCall } from "@/lib/forge/ledger";
import { ownerCapToProviderUsd } from "@/lib/forge/pricing";
import type { Reply } from "@/lib/forge/sdk";
import { withCatalogCredit } from "@/lib/usage/catalog-credit";

export async function withForgeCharge<T extends Reply>(
  userId: string,
  ownerMaxUsd: number,
  run: (providerCapUsd: number) => Promise<T>
) {
  const askedProviderUsd = ownerCapToProviderUsd(ownerMaxUsd);
  let billedProviderUsd: number | null = null;
  let alreadyBilled = false;
  const credit = await withCatalogCredit(
    userId,
    askedProviderUsd,
    async (providerCapUsd) => {
      const reply = await run(providerCapUsd);
      alreadyBilled = await forgeCallAlreadyBilled(reply.callId);
      billedProviderUsd = providerCostFromReply({
        alreadyBilled,
        costUsd: reply.costUsd,
        originalCostUsd: reply.originalCostUsd,
        replayed: reply.replayed,
      });
      return {
        providerCostUsd: billedProviderUsd,
        value: reply,
      };
    }
  );
  if (!credit.ok) {
    return credit;
  }
  const reply = credit.value;
  if (alreadyBilled && (reply.replayed || reply.costUsd === 0)) {
    return credit;
  }
  await recordForgeCall({
    billedCustomerUsd: credit.costUsd,
    billedProviderUsd: billedProviderUsd ?? 0,
    callId: reply.callId,
    overage: credit.overage,
    pending: Boolean(reply.asyncDescriptor),
    usageEventId: credit.usageEventId,
    userId,
  });
  return credit;
}
