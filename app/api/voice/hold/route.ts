import { twilioCallbackUrl } from "@/lib/voice/callback-url";
import { handleHoldCallback } from "@/lib/voice/hold";

// Twilio posts here while a caller waits in the queue. The request is checked
// against the subaccount signature before any TwiML is returned.
export async function POST(request: Request) {
  const raw = await request.text();
  const params = Object.fromEntries(new URLSearchParams(raw));
  const result = await handleHoldCallback({
    params,
    signature: request.headers.get("x-twilio-signature") ?? "",
    url: twilioCallbackUrl(request),
  });
  if (!(result.ok && result.twiml)) {
    return new Response("forbidden", { status: 403 });
  }
  return new Response(result.twiml, {
    headers: { "content-type": "text/xml; charset=utf-8" },
  });
}
