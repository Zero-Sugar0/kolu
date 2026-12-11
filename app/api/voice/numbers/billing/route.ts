import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { billExtraNumbers } from "@/lib/voice/number-billing";

// Called monthly by QStash. QStash signs each request; verifySignatureAppRouter rejects
// anything else.
export const maxDuration = 300;

async function handler(): Promise<Response> {
  return Response.json(await billExtraNumbers());
}

export const POST = verifySignatureAppRouter(handler);
