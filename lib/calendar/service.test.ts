import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import {
  CalendarConflictError,
  createEvent,
  updateEvent,
} from "@/lib/calendar/service";
import { db } from "@/lib/db/queries";

// Runs only against a real database (POSTGRES_URL). Reminders are not set, so no timers are created.
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("calendar conflicts", { skip: !hasDatabase }, () => {
  let userId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`cal-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  after(async () => {
    await db.execute(
      sql`DELETE FROM "CalendarEvent" WHERE "userId" = ${userId}`
    );
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("refuses an overlapping booking and names the event it clashes with", async () => {
    const first = await createEvent({
      endsAt: new Date("2026-12-10T11:00:00Z"),
      source: "owner",
      startsAt: new Date("2026-12-10T10:00:00Z"),
      title: "Site visit",
      userId,
    });
    await assert.rejects(
      createEvent({
        endsAt: new Date("2026-12-10T10:30:00Z"),
        source: "agent",
        startsAt: new Date("2026-12-10T10:15:00Z"),
        title: "Call",
        userId,
      }),
      (error: unknown) =>
        error instanceof CalendarConflictError &&
        error.conflicts.some((item) => item.id === first.id)
    );
  });

  it("allows back-to-back events, and allows a clash only when it is explicitly agreed", async () => {
    await createEvent({
      endsAt: new Date("2026-12-10T12:00:00Z"),
      source: "agent",
      startsAt: new Date("2026-12-10T11:00:00Z"),
      title: "Next job",
      userId,
    });
    const agreed = await createEvent({
      allowConflict: true,
      endsAt: new Date("2026-12-10T10:45:00Z"),
      source: "owner",
      startsAt: new Date("2026-12-10T10:15:00Z"),
      title: "Overlap agreed",
      userId,
    });
    assert.equal(agreed.title, "Overlap agreed");
  });

  it("refuses to move an event into a clash, and moves it when the clash is agreed", async () => {
    const free = await createEvent({
      endsAt: new Date("2026-12-10T15:00:00Z"),
      source: "agent",
      startsAt: new Date("2026-12-10T14:00:00Z"),
      title: "Quote",
      userId,
    });
    await assert.rejects(
      updateEvent({
        eventId: free.id,
        patch: { startsAt: new Date("2026-12-10T10:30:00Z") },
        userId,
      }),
      CalendarConflictError
    );
    const moved = await updateEvent({
      allowConflict: true,
      eventId: free.id,
      patch: { startsAt: new Date("2026-12-10T10:30:00Z") },
      userId,
    });
    assert.equal(moved?.startsAt.toISOString(), "2026-12-10T10:30:00.000Z");
  });
});
