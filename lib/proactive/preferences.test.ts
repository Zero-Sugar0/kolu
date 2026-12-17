import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_TIMES,
  proactiveInputSchema,
  SCHEDULE_PRESETS,
} from "@/lib/proactive/preferences";

describe("proactiveInputSchema", () => {
  it("accepts any number of quarter-hour times up to twelve, on any days", () => {
    const result = proactiveInputSchema.safeParse({
      checkInDays: [1, 3, 5],
      checkInTimes: ["07:30", "09:15", "11:00", "13:45", "16:30", "18:00"],
    });
    assert.equal(result.success, true);
  });

  it("refuses more times than the limit", () => {
    const times = Array.from(
      { length: MAX_TIMES + 1 },
      (_, i) => `${String(i % 24).padStart(2, "0")}:00`
    );
    const result = proactiveInputSchema.safeParse({
      checkInDays: [1],
      checkInTimes: [...new Set(times)],
    });
    assert.equal(result.success, false);
  });

  it("refuses a time that is not on the quarter hour", () => {
    assert.equal(
      proactiveInputSchema.safeParse({
        checkInDays: [1],
        checkInTimes: ["08:10"],
      }).success,
      false
    );
  });

  it("refuses a schedule with no days", () => {
    assert.equal(
      proactiveInputSchema.safeParse({
        checkInDays: [],
        checkInTimes: ["08:00"],
      }).success,
      false
    );
  });

  it("accepts no times, which turns checks off", () => {
    assert.equal(
      proactiveInputSchema.safeParse({ checkInDays: [1], checkInTimes: [] })
        .success,
      true
    );
  });
});

describe("SCHEDULE_PRESETS", () => {
  it("only offers schedules the server accepts", () => {
    for (const preset of SCHEDULE_PRESETS) {
      assert.equal(
        proactiveInputSchema.safeParse({
          checkInDays: [1, 2, 3, 4, 5, 6, 7],
          checkInTimes: preset.times,
        }).success,
        true,
        preset.label
      );
    }
  });
});
