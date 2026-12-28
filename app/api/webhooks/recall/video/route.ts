import { verifyRecallWebhookRequest } from "@/lib/meetings/recall-verify";
import { storeScreenshareFrame } from "@/lib/meetings/screenshare-store";

export async function POST(request: Request) {
  const raw = await request.text();
  try {
    verifyRecallWebhookRequest({
      headers: Object.fromEntries(request.headers.entries()),
      payload: raw,
    });
  } catch {
    return Response.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }
  try {
    const payload: unknown = JSON.parse(raw);
    await storeScreenshareFrame(payload);
    return Response.json({ received: true });
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
}
