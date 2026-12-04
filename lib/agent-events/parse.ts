import { z } from "zod";

// The fields we need from a Composio V3 trigger message. Composio sends the
// user id we registered with the trigger; it must be a uuid to be ours.
const triggerMessageSchema = z.object({
  data: z.record(z.string(), z.unknown()),
  id: z.string().min(1).max(200),
  metadata: z.object({
    toolkit_slug: z.string().optional(),
    trigger_id: z.string().min(1),
    trigger_slug: z.string().min(1),
    user_id: z.uuid().nullable(),
  }),
  type: z.literal("composio.trigger.message"),
});

export type ComposioTriggerMessage = z.infer<typeof triggerMessageSchema>;

export type ParsedTriggerEvent = {
  id: string;
  userId: string;
  triggerSlug: string;
  triggerId: string;
  toolkitSlug?: string;
  data: Record<string, unknown>;
  // The whole message, kept for the event record.
  payload: Record<string, unknown>;
};

// Returns null for anything that is not a trigger message for a user.
export function parseComposioTriggerMessage(
  body: unknown
): ParsedTriggerEvent | null {
  const parsed = triggerMessageSchema.safeParse(body);
  if (!parsed.success) {
    return null;
  }
  const { id, metadata, data } = parsed.data;
  const userId = metadata.user_id;
  if (userId === null) {
    return null;
  }
  return {
    data,
    id,
    payload: body as Record<string, unknown>,
    toolkitSlug: metadata.toolkit_slug,
    triggerId: metadata.trigger_id,
    triggerSlug: metadata.trigger_slug,
    userId,
  };
}
