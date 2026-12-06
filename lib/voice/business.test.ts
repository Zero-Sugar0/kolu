import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  describeWeekHours,
  parseWeekHours,
  STARTER_WEEK,
  serializeWeekHours,
} from "@/lib/voice/business";

describe("opening hours", () => {
  it("reads nothing as no hours, so the prompt says nothing", () => {
    assert.deepEqual(describeWeekHours(""), []);
  });

  it("describes each day in plain words", () => {
    const week = { ...STARTER_WEEK, sat: { close: "14:00", open: "10:00" } };
    const lines = describeWeekHours(serializeWeekHours(week));
    assert.equal(lines[0], "Monday 9:00 AM to 5:00 PM");
    assert.equal(lines[5], "Saturday 10:00 AM to 2:00 PM");
    assert.equal(lines[6], "Sunday closed");
  });

  it("drops a day whose times are not valid", () => {
    const week = parseWeekHours(
      JSON.stringify({ mon: { close: "25:00", open: "09:00" } })
    );
    assert.equal(week.mon, null);
  });

  it("treats text that is not a week as the starter week", () => {
    assert.deepEqual(parseWeekHours("Mon to Fri 9 to 5"), STARTER_WEEK);
  });
});
