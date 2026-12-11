import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { barGeometry, summariseSeries } from "@/lib/dashboard/chart";

describe("barGeometry", () => {
  it("scales the tallest bar to the full height and keeps every bar inside the width", () => {
    const bars = barGeometry([0, 5, 10], 300, 100);
    assert.equal(bars[2].height, 100);
    assert.equal(bars[1].height, 50);
    assert.equal(bars[0].height, 0);
    for (const bar of bars) {
      assert.ok(bar.x >= 0 && bar.x + bar.width <= 300);
    }
  });

  it("draws empty bars when every value is zero, without dividing by zero", () => {
    assert.deepEqual(
      barGeometry([0, 0]).map((bar) => bar.height),
      [0, 0]
    );
    assert.deepEqual(barGeometry([]), []);
  });
});

describe("summariseSeries", () => {
  it("gives the total, the average and the peak point", () => {
    const summary = summariseSeries([
      { label: "Mon", value: 2 },
      { label: "Tue", value: 7 },
      { label: "Wed", value: 3 },
    ]);
    assert.equal(summary.total, 12);
    assert.equal(summary.average, 4);
    assert.deepEqual(summary.peak, { index: 1, label: "Tue", value: 7 });
  });

  it("rounds the average to one decimal place", () => {
    assert.equal(
      summariseSeries([
        { label: "a", value: 1 },
        { label: "b", value: 2 },
      ]).average,
      1.5
    );
    assert.equal(
      summariseSeries([
        { label: "a", value: 1 },
        { label: "b", value: 1 },
        { label: "c", value: 2 },
      ]).average,
      1.3
    );
  });

  it("has no peak when every point is zero or the series is empty", () => {
    assert.equal(summariseSeries([{ label: "a", value: 0 }]).peak, null);
    assert.deepEqual(summariseSeries([]), { average: 0, peak: null, total: 0 });
  });

  it("takes the first of two equal peaks, so the highlight is stable", () => {
    const summary = summariseSeries([
      { label: "a", value: 5 },
      { label: "b", value: 5 },
    ]);
    assert.equal(summary.peak?.index, 0);
  });
});
