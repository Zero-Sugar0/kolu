import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { notifyOwner } from "@/lib/voice/notify";
import { billExtraNumbers } from "@/lib/voice/number-billing";
import { releasePhoneNumber } from "@/lib/voice/service";

// Called monthly by QStash. QStash signs each request; verifySignatureAppRouter rejects
// anything else.
export const maxDuration = 300;

async function handler(): Promise<Response> {
  return Response.json(
    await billExtraNumbers({ notify: notifyOwner, release: releasePhoneNumber })
  );
}

export const POST = verifySignatureAppRouter(handler);
