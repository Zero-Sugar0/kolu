import { z } from "zod";

export const orderEventSchema = z.object({
  data: z.object({
    customer: z
      .object({ external_id: z.string().nullable().optional() })
      .nullable()
      .optional(),
    id: z.string(),
    product_id: z.string().nullable().optional(),
    status: z.string().optional(),
  }),
  type: z.string(),
});

export type OrderEvent = z.infer<typeof orderEventSchema>;

export function isTopUpOrderEvent(type: string): boolean {
  return type === "order.paid" || type === "order.refunded";
}
