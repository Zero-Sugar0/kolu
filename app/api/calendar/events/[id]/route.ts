import { z } from "zod";
import { cancelEvent } from "@/lib/calendar/service";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

// The owner can only cancel an event from the calendar. Editing and deleting stay
// with the agent, which asks before it changes anything.
const bodySchema = z.object({ status: z.literal("cancelled") });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return badInput("That event could not be found.");
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput("Only cancelling an event is allowed here.");
  }
  const event = await cancelEvent({ eventId: id, userId });
  if (!event) {
    return Response.json({ error: "Event not found." }, { status: 404 });
  }
  return Response.json({ event });
}
