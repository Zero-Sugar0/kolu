import { retryUnreportedCharges } from "@/lib/billing/charge-retry";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";

// Called by QStash. Retries BillingCharge rows that were recorded but not yet
// accepted by Polar. Polar skips a duplicate external_id.
export const maxDuration = 300;

async function handler(): Promise<Response> {
  return Response.json(await retryUnreportedCharges());
}

export const POST = verifyQStashAppRouter(handler);
