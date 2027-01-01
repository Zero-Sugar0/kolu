import { webhooks } from "@polar-sh/sdk/2026-10";
import {
  isTopUpOrderEvent,
  orderEventSchema,
} from "@/lib/billing/order-events";
import {
  isSubscriptionEvent,
  subscriptionEventSchema,
} from "@/lib/billing/subscription-events";
import { applySubscriptionEvent } from "@/lib/billing/subscriptions";
import { grantTopUp, refundTopUp } from "@/lib/billing/topups";
import { wakeMissionsForCredits } from "@/lib/missions/credit-wake";
import {
  rememberWebhookDelivery,
  webhookAlreadyProcessed,
} from "@/lib/webhooks/replay";

// Polar sends subscription changes and one-time orders here. The body is
// verified against the webhook secret before anything is written.
export async function POST(request: Request) {
  const secret = process.env.POLAR_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json(
      { error: "Polar webhook verification is not configured." },
      { status: 503 }
    );
  }

  const body = await request.text();
  const headers = Object.fromEntries(request.headers.entries());

  let payload: unknown;
  try {
    payload = await webhooks.validateEvent(body, headers, secret);
  } catch (error) {
    if (error instanceof webhooks.PolarWebhookVerificationError) {
      return Response.json({ error: "Invalid signature." }, { status: 403 });
    }
    if (error instanceof webhooks.PolarWebhookUnknownTypeError) {
      return new Response(null, { status: 202 });
    }
    return Response.json({ error: "Invalid webhook body." }, { status: 400 });
  }

  const webhookId = request.headers.get("webhook-id") ?? "";
  if (webhookId && (await webhookAlreadyProcessed("polar", webhookId))) {
    return new Response(null, { status: 202 });
  }

  const type =
    typeof payload === "object" && payload !== null && "type" in payload
      ? String(payload.type)
      : "";

  if (isTopUpOrderEvent(type)) {
    const event = orderEventSchema.safeParse(payload);
    if (!event.success) {
      return Response.json(
        { error: "Malformed order event." },
        { status: 400 }
      );
    }
    const userId = event.data.data.customer?.external_id;
    const productId = event.data.data.product_id;
    if (!(userId && productId)) {
      return new Response(null, { status: 202 });
    }
    if (type === "order.paid") {
      const result = await grantTopUp({
        polarOrderId: event.data.data.id,
        productId,
        userId,
      });
      if (result === "granted") {
        await wakeMissionsForCredits(userId);
      }
      await rememberWebhookDelivery("polar", webhookId);
      return new Response(null, { status: 202 });
    }
    await refundTopUp({
      polarOrderId: event.data.data.id,
      productId,
      userId,
    });
    await rememberWebhookDelivery("polar", webhookId);
    return new Response(null, { status: 202 });
  }

  if (!isSubscriptionEvent(type)) {
    await rememberWebhookDelivery("polar", webhookId);
    return new Response(null, { status: 202 });
  }

  const event = subscriptionEventSchema.safeParse(payload);
  if (!event.success) {
    return Response.json(
      { error: "Malformed subscription event." },
      { status: 400 }
    );
  }

  await applySubscriptionEvent(event.data);
  await rememberWebhookDelivery("polar", webhookId);
  return new Response(null, { status: 202 });
}
