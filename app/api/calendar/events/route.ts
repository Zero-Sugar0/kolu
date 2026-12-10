import { z } from "zod";
import { CalendarError, createEvent } from "@/lib/calendar/service";
import { badInput, currentOwner, unauthorized } from "@/lib/voice/api-auth";

const bodySchema = z.object({
  notes: z.string().max(2000).optional(),
  remindBeforeMinutes: z
    .number()
    .int()
    .min(0)
    .max(7 * 24 * 60)
    .nullable()
    .optional(),
  startsAt: z.iso.datetime({ offset: true }),
  timeZone: z.string().max(64).optional(),
  title: z.string().min(1).max(200),
});

// The owner adds an event from the Workbook calendar. It is recorded as made by
// the owner, so the calendar can tell it apart from the agent's events.
export async function POST(request: Request) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput(parsed.error.issues[0]?.message ?? "Check the event");
  }
  const startsAt = new Date(parsed.data.startsAt);
  const remindAt =
    parsed.data.remindBeforeMinutes === null ||
    parsed.data.remindBeforeMinutes === undefined
      ? null
      : new Date(startsAt.getTime() - parsed.data.remindBeforeMinutes * 60_000);
  try {
    const event = await createEvent({
      notes: parsed.data.notes,
      remindAt,
      source: "owner",
      startsAt,
      timeZone: parsed.data.timeZone,
      title: parsed.data.title,
      userId,
    });
    return Response.json({ event }, { status: 201 });
  } catch (error) {
    if (error instanceof CalendarError) {
      return badInput(error.message);
    }
    console.error("[calendar] create event failed", error);
    return Response.json(
      { error: "The event could not be saved. Try again." },
      { status: 500 }
    );
  }
}
