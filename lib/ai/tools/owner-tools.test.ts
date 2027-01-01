import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createCalendarTools } from "@/lib/ai/tools/calendar";
import { createContactTools } from "@/lib/ai/tools/owner-contacts";

const USER = "user-test";
const CHAT = "chat-test";

// Calls a tool's execute with no AI SDK context. Only the paths that return before
// the database are run here.
async function run(tool: unknown, input: unknown) {
  const { execute } = tool as {
    execute: (input: unknown, options: unknown) => unknown;
  };
  return await execute(input, {});
}

describe("resolveDateTime", () => {
  const { resolveDateTime } = createBusinessTools(USER, "Africa/Accra");

  it("reads a wall-clock time in the saved zone", async () => {
    const result = (await run(resolveDateTime, {
      value: "2027-01-05T09:00:00",
    })) as { iso: string; readable: string; timeZone: string };
    assert.equal(result.iso, "2027-01-05T09:00:00.000Z");
    assert.equal(result.timeZone, "Africa/Accra");
    assert.match(result.readable, /Tuesday/);
  });

  it("refuses a wall-clock time when no zone is saved", async () => {
    const tools = createBusinessTools(USER);
    const result = (await run(tools.resolveDateTime, {
      value: "2027-01-05T09:00:00",
    })) as { error?: string };
    assert.match(result.error ?? "", /time zone is not set/);
  });

  it("rejects an unknown zone", async () => {
    const result = (await run(resolveDateTime, {
      timeZone: "Mars/Olympus",
      value: "2027-01-05T09:00:00",
    })) as { error?: string };
    assert.match(result.error ?? "", /Unknown time zone/);
  });
});

describe("calendarFindFreeSlots", () => {
  it("refuses to search without a saved zone", async () => {
    const tools = createCalendarTools(USER, { chatId: CHAT });
    const result = (await run(tools.calendarFindFreeSlots, {
      durationMinutes: 30,
      from: "2027-01-05T08:00:00Z",
      to: "2027-01-05T17:00:00Z",
    })) as { error?: string };
    assert.match(result.error ?? "", /time zone is not set/);
  });

  it("rejects a window longer than 14 days before reading the calendar", async () => {
    const tools = createCalendarTools(USER, { chatId: CHAT, timeZone: "UTC" });
    const result = (await run(tools.calendarFindFreeSlots, {
      durationMinutes: 30,
      from: "2027-01-01T00:00:00Z",
      to: "2027-02-01T00:00:00Z",
    })) as { error?: string };
    assert.match(result.error ?? "", /14 days/);
  });
});

describe("contactSet", () => {
  it("refuses an empty change before the database", async () => {
    const { contactSet } = createContactTools(USER);
    const result = (await run(contactSet, {
      contactId: "00000000-0000-4000-8000-000000000001",
    })) as { error?: string };
    assert.match(result.error ?? "", /at least one field/);
  });
});
