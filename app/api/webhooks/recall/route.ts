import { after } from "next/server";
import {
  processRecallEvent,
  verifyRequestFromRecall,
} from "@/lib/meetings/recall";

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
  } catch (error) {
    console.error("[recall] rejected webhook", error);
    return Response.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let event: unknown;
  try {
    event = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const webhookId =
    request.headers.get("webhook-id") ??
    request.headers.get("svix-id") ??
    undefined;
  after(async () => {
    try {
      await processRecallEvent(
        event as Parameters<typeof processRecallEvent>[0],
        webhookId
      );
    } catch (error) {
      console.error("[recall] processing failed", error);
    }
  });
  return Response.json({ received: true });
}
