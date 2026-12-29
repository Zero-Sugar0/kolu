import { handleAmdCallback } from "@/lib/voice/amd";

// Twilio posts answering-machine detection results here. The request is checked
// against the subaccount signature before the call is treated as voicemail.
export async function POST(request: Request) {
  const raw = await request.text();
  const params = Object.fromEntries(new URLSearchParams(raw));
  const result = await handleAmdCallback({
    params,
    signature: request.headers.get("x-twilio-signature") ?? "",
    url: request.url,
  });
  if (!result.ok) {
    return new Response("forbidden", { status: 403 });
  }
  return new Response(null, { status: 204 });
}
