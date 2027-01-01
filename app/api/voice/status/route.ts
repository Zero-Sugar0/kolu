import { twilioCallbackUrl } from "@/lib/voice/callback-url";
import { handleStatusCallback } from "@/lib/voice/status";

// Twilio posts each call status change here. The request is checked against the
// signature of the subaccount that placed the call, so nobody else can finish a call.
export async function POST(request: Request) {
  const raw = await request.text();
  const params = Object.fromEntries(new URLSearchParams(raw));
  const result = await handleStatusCallback({
    params,
    signature: request.headers.get("x-twilio-signature") ?? "",
    url: twilioCallbackUrl(request),
  });
  if (!result.ok) {
    return new Response("forbidden", { status: 403 });
  }
  return new Response(null, { status: 204 });
}
