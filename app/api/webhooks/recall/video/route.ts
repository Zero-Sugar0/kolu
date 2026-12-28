import { verifyRequestFromRecall } from "@/lib/meetings/recall";
import { storeScreenshareFrame } from "@/lib/meetings/screenshare-store";

export async function POST(request: Request) {
  const raw = await request.text();
  try {
    verifyRequestFromRecall({
      headers: Object.fromEntries(request.headers.entries()),
      payload: raw,
      secret:
        process.env.RECALL_SVIX_WEBHOOK_SECRET ??
        process.env.RECALL_WORKSPACE_VERIFICATION_SECRET ??
        "",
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
