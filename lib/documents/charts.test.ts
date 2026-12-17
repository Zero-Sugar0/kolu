import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { barGeometry, donutSlices, lineGeometry } from "@/lib/documents/charts";

const points = [
  { label: "Jan", value: 10 },
  { label: "Feb", value: 5 },
];

describe("barGeometry", () => {
  it("makes the tallest bar fill the height and keeps every bar inside the width", () => {
    const bars = barGeometry(points, 200, 100);
    assert.equal(bars[0].height, 100);
    assert.equal(bars[1].height, 50);
    for (const bar of bars) {
      assert.ok(bar.x >= 0 && bar.x + bar.width <= 200);
    }
  });
});

describe("lineGeometry", () => {
  it("places the first point at the left and the last at the right", () => {
    const line = lineGeometry(points, 200, 100);
    assert.equal(line[0].x, 0);
    assert.equal(line[1].x, 200);
    assert.equal(line[0].y, 0);
  });
});

describe("donutSlices", () => {
  it("shares add up to the whole, and each arc picks up where the last ended", () => {
    const slices = donutSlices([
      { label: "a", value: 1 },
      { label: "b", value: 3 },
    ]);
    assert.equal(slices[0].start, 0);
    assert.ok(Math.abs(slices[0].end - 0.25) < 1e-9);
    assert.ok(Math.abs(slices[1].end - 1) < 1e-9);
    assert.equal(slices[1].start, slices[0].end);
  });
});
