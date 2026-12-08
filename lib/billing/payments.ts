import "server-only";
import { createAppPolar } from "@/lib/billing/polar-client";

export type PaymentRow = {
  amountUsd: number;
  createdAt: Date;
  id: string;
  product: string;
  status: string;
};

export type PaymentHistory =
  | { state: "not-configured" }
  | { state: "error" }
  | { payments: PaymentRow[]; state: "ok" };

// Paid orders for one Kolu user, from Polar. The customer is matched by the
// Kolu user ID that the checkout was created with.
export async function paymentHistory(userId: string): Promise<PaymentHistory> {
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    return { state: "not-configured" };
  }
  try {
    const polar = createAppPolar(accessToken);
    const page = await polar.orders.list({
      external_customer_id: userId,
      limit: 50,
    });
    return {
      payments: page.items.map((order) => ({
        amountUsd: order.total_amount / 100,
        createdAt: new Date(order.created_at),
        id: order.id,
        product: order.product?.name ?? "Plan",
        status: order.status,
      })),
      state: "ok",
    };
  } catch (error) {
    console.error("[billing] could not load payments", error);
    return { state: "error" };
  }
}
