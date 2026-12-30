import { z } from "zod";
import {
  CalendarError,
  cancelEvent,
  updateEvent,
} from "@/lib/calendar/service";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const cancelSchema = z.object({ status: z.literal("cancelled") });
const editSchema = z.object({
  notes: z.string().max(2000).nullable().optional(),
  remindBeforeMinutes: z.number().int().min(0).nullable().optional(),
  startsAt: z.iso.datetime({ offset: true }).optional(),
  timeZone: z.string().max(64).optional(),
  title: z.string().min(1).max(200).optional(),
});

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
  const body = await request.json().catch(() => null);
  const cancel = cancelSchema.safeParse(body);
  if (cancel.success) {
    const event = await cancelEvent({ eventId: id, userId });
    if (!event) {
      return Response.json({ error: "Event not found." }, { status: 404 });
    }
    return Response.json({ event });
  }
  const parsed = editSchema.safeParse(body);
  if (!parsed.success) {
    return badInput("Check the event and try again.");
  }
  const startsAt = parsed.data.startsAt
    ? new Date(parsed.data.startsAt)
    : undefined;
  let remindAt: Date | null | undefined;
  if (parsed.data.remindBeforeMinutes === null) {
    remindAt = null;
  } else if (
    parsed.data.remindBeforeMinutes !== undefined &&
    (startsAt || parsed.data.startsAt === undefined)
  ) {
    const start = startsAt;
    if (!start) {
      return badInput("Pick a start time to set a reminder.");
    }
    remindAt = new Date(
      start.getTime() - parsed.data.remindBeforeMinutes * 60_000
    );
  }
  try {
    const event = await updateEvent({
      eventId: id,
      patch: {
        notes: parsed.data.notes,
        remindAt,
        startsAt,
        title: parsed.data.title?.trim(),
      },
      timeZone: parsed.data.timeZone,
      userId,
    });
    if (!event) {
      return Response.json({ error: "Event not found." }, { status: 404 });
    }
    return Response.json({ event });
  } catch (error) {
    if (error instanceof CalendarError) {
      return badInput(error.message);
    }
    console.error("[calendar] update event failed", error);
    return Response.json(
      { error: "The event could not be saved. Try again." },
      { status: 500 }
    );
  }
}
